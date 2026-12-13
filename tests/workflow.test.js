import { expect, test } from "bun:test";
import { data, Evaluator, Lexer, Parser } from "@actions/expressions";

async function workflow(path) {
  return Bun.YAML.parse(await Bun.file(path).text());
}

const { jobs } = await workflow("examples/agent.yml");
const review = await workflow(".github/workflows/review.lock.yml");
const fix = await workflow(".github/workflows/fix.lock.yml");

function evaluate(condition, context, cancelled = false) {
  const fn = { name: "cancelled", minArgs: 0, maxArgs: 0, call: () => new data.BooleanData(cancelled) };
  const source = condition.trim().replace(/^\$\{\{(.*)\}\}$/s, "$1");
  const tokens = new Lexer(source).lex().tokens;
  const expression = new Parser(tokens, Object.keys(context), [fn]).parse();
  const values = JSON.parse(JSON.stringify(context), data.reviver);
  return new Evaluator(expression, values, new Map([[fn.name, fn]])).evaluate().value;
}

const bot = "nightshift[bot]";

function run({ actor = "owner", author = "owner", fork = false, attempt = 1,
  tests = "success", reviews = "success", cancelled = false } = {}) {
  const context = {
    github: {
      actor, triggering_actor: actor, repository_owner: "owner", run_attempt: attempt,
      event_name: "pull_request",
      event: {
        repository: { id: 1, default_branch: "main" },
        pull_request: {
          head: { repo: { id: fork ? 2 : 1 }, ref: "feature" },
          base: { ref: "main" }, user: { login: author },
        },
      },
    },
    vars: { NIGHTSHIFT_APP_BOT: bot },
    needs: {
      test: { result: tests }, review: { result: reviews },
      pre_activation: { outputs: { activated: "true" } },
    },
  };
  const enabled = (job, callee) => evaluate(job.if, context, cancelled)
    && evaluate(callee.jobs.activation.if, context);
  return { review: enabled(jobs.review, review), fix: enabled(jobs.fix, fix) };
}

test("one repair job handles either or both failures", () => {
  expect(jobs.fix.needs).toEqual(["test", "review"]);
  expect(jobs.fix.strategy).toBeUndefined();
  expect(jobs.review.strategy["fail-fast"]).toBe(false);
  expect(run()).toEqual({ review: true, fix: false });
  expect(run({ tests: "failure" }).fix).toBe(true);
  expect(run({ reviews: "failure" }).fix).toBe(true);
  expect(run({ tests: "failure", reviews: "failure" }).fix).toBe(true);
});

test("bot pushes get reviewed, reruns and cancellations cannot retry a fix", () => {
  expect(run({ actor: bot, reviews: "failure" })).toEqual({ review: true, fix: false });
  expect(run({ attempt: 2, tests: "failure" }).fix).toBe(false);
  expect(run({ cancelled: true, reviews: "failure" }).fix).toBe(false);
});

test("untrusted PRs run neither agent", () => {
  for (const input of [{ fork: true }, { actor: "other" }, { author: "other" }]) {
    expect(run({ ...input, tests: "failure" })).toEqual({ review: false, fix: false });
  }
});

test("only a posted comment trips the findings job", () => {
  const findings = review.jobs.findings;
  const posted = comment_id => evaluate(findings.if, {
    needs: {
      detection: { result: "success", outputs: { detection_success: "true" } },
      safe_outputs: { outputs: { comment_id } },
    },
  });
  expect(posted("")).toBe(false);
  expect(posted("123")).toBe(true);
  const url = "https://github.com/owner/repo/pull/1#issuecomment-123";
  const result = Bun.spawnSync(["bash", "-c", findings.steps.at(-1).run], {
    env: { ...process.env, COMMENT_URL: url },
  });
  expect(result.exitCode).toBe(1);
  expect(result.stdout.toString()).toContain(url);
});

test("only the fixer checks out with App credentials", () => {
  expect(JSON.stringify(review.jobs.agent)).not.toContain("NIGHTSHIFT_APP_PRIVATE_KEY");
  expect(review.jobs.agent.permissions.contents).toBe("read");
  expect(fix.jobs.agent.permissions.contents).toBe("read");
  const checkout = fix.jobs.safe_outputs.steps.find(step => step.uses?.startsWith("actions/checkout@"));
  expect(checkout.with.token).toBe("${{ steps.safe-outputs-app-token.outputs.token }}");
});

test("the review comment uses the App identity without a code-write token", () => {
  const steps = review.jobs.safe_outputs.steps;
  const token = steps.find(step => step.id === "add-comment-app-token");
  expect(jobs.review.secrets.NIGHTSHIFT_APP_PRIVATE_KEY).toBe("${{ secrets.NIGHTSHIFT_APP_PRIVATE_KEY }}");
  expect(token.with["private-key"]).toBe(jobs.review.secrets.NIGHTSHIFT_APP_PRIVATE_KEY);
  expect(token.with.repositories).toBe("${{ github.event.repository.name }}");
  expect(token.with["permission-contents"]).toBeUndefined();
  const publish = steps.find(step => step.id === "process_safe_outputs");
  const config = JSON.parse(publish.env.GH_AW_SAFE_OUTPUTS_HANDLER_CONFIG);
  expect(config.add_comment["github-token"]).toBe("${{ steps.add-comment-app-token.outputs.token }}");
});
