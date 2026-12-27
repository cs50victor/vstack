import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const pr = {
  number: 3,
  url: "https://api.github.com/repos/owner/repo/pulls/3",
  state: "open",
  user: { id: 2 },
  head: { repo: { id: 42 }, ref: "main", sha: "a".repeat(40) },
  base: { ref: "main", sha: "b".repeat(40) },
};
const contributor = { id: 3 };
const request = {
  action: "created",
  repository: { owner: { type: "Organization", id: 1 }, id: 11, default_branch: "main" },
  sender: contributor,
  comment: { user: contributor, body: "/vstack review" },
  issue: { number: 3, pull_request: {} },
};
const reply = {
  action: "created",
  repository: request.repository,
  sender: contributor,
  comment: { user: contributor, body: "What about empty inputs?", in_reply_to_id: 42 },
  pull_request: pr,
};
const root = {
  user: { login: "github-actions[bot]" },
  body: "**vstack/code-quality** Simplify this branch.",
  pull_request_url: pr.url,
};

async function run(
  job: "target" | "verify" | "update-review-status",
  data: {
    eventName?: string;
    event?: unknown;
    parent?: unknown;
    target?: unknown;
    items?: unknown[];
    pages?: unknown[];
    env?: Record<string, string>;
  } = {},
) {
  const cwd = mkdtempSync(join(tmpdir(), "vstack-"));
  try {
    const files = {
      event: data.event ?? request,
      pr: data.target ?? pr,
      root: data.parent ?? root,
      result: { items: data.items },
      pages: data.pages,
    };
    for (const [name, value] of Object.entries(files))
      if (value !== undefined) await Bun.write(join(cwd, name + ".json"), JSON.stringify(value));

    const result = Bun.spawnSync([process.execPath, join(process.cwd(), "scripts", job + ".ts")], {
      cwd,
      env: {
        PATH: `${process.cwd()}/tests/fixtures:${process.env.PATH}`,
        GITHUB_EVENT_NAME: data.eventName ?? "issue_comment",
        GITHUB_EVENT_PATH: "event.json",
        GITHUB_OUTPUT: "outputs",
        GITHUB_REPOSITORY: "owner/repo",
        GITHUB_RUN_ID: "123",
        OPENAI_BASE_URL: "https://gateway.example/v1/",
        REVIEW_OUTPUT: "result.json",
        THREAD_ID: "0",
        REVIEWER: "code-quality",
        PR_NUMBER: "3",
        ...data.env,
      },
    });
    if (!result.success) throw new Error(result.stderr.toString());
    if (job === "verify") return await Bun.file(join(cwd, "result.json")).text();
    const outputs = Bun.file(join(cwd, "outputs"));
    return (await outputs.exists()) ? await outputs.text() : "";
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

const reviewerMatrix = [
  { reviewer: "code-quality", label: "code quality" },
  { reviewer: "evidence-checker", label: "evidence checker" },
  { reviewer: "pr-scope", label: "pr scope" },
];
const allReviewers = `reviewers=${JSON.stringify(reviewerMatrix)}`;

const ci = {
  event: "pull_request",
  head_sha: pr.head.sha,
  head_branch: pr.head.ref,
  head_repository: pr.head.repo,
  pull_requests: [{ number: pr.number }],
};

test("requested PR CI starts one pending status per reviewer, including forks", async () => {
  for (const pull_requests of [ci.pull_requests, []]) {
    const output = await run("target", {
      eventName: "workflow_run",
      event: { action: "requested", workflow_run: { ...ci, pull_requests } },
      target: [pr],
    });
    expect(output).toContain(allReviewers);
    expect(output).toContain(`head=${pr.head.sha}`);
    expect(output.match(/state=pending/g)).toHaveLength(reviewerMatrix.length);
    for (const { label } of reviewerMatrix) expect(output).toContain(`context=vstack / review (${label})`);
    expect(output).toContain("/actions/runs/123");
    expect(output.match(/context=/g)).toHaveLength(reviewerMatrix.length);
  }
});

test("ignore unrelated, stale, closed or ambiguous CI runs", async () => {
  for (const overrides of [
    { event: "push" }, { head_branch: "other" }, { head_repository: { id: 4 } },
    { pull_requests: [{ number: 8 }] }, { head_sha: "d".repeat(40) },
  ]) {
    const event = { action: "requested", workflow_run: { ...ci, ...overrides } };
    expect(await run("target", { eventName: "workflow_run", event, target: [pr] })).toBe("");
  }
  const event = { action: "requested", workflow_run: { ...ci, pull_requests: [] } };
  for (const target of [[{ ...pr, state: "closed" }], [pr, { ...pr, number: 4 }]]) {
    expect(await run("target", { eventName: "workflow_run", event, target })).toBe("");
  }
  expect(await run("target", { eventName: "workflow_run", event: { ...event, action: "completed" }, target: [pr] })).toBe("");
});

test("review commands mark checks pending but inline replies leave them alone", async () => {
  expect(await run("target")).toContain("context=vstack / review (code quality)");
  const output = await run("target", { eventName: "pull_request_review_comment", event: reply });
  expect(output).toContain("code-quality");
  expect(output).not.toContain("state=pending");
  await expect(run("target", { env: { DENY_STATUS: "true" } })).rejects.toThrow("denied");
});

test("automatic reviews use the revision from the fork PR event", async () => {
  const head = { ...pr.head, sha: "c".repeat(40) };
  for (const action of ["opened", "reopened", "synchronize"]) {
    const outputs = await run("target", {
      eventName: "pull_request_target",
      event: { action, pull_request: { ...pr, head } },
    });
    expect(outputs).toContain(allReviewers);
    expect(outputs).toContain(`head=${head.sha}\n`);
    expect(outputs).toContain(`statuses/${head.sha}`);
  }
});

test("unrelated events and closed PRs never start an automatic review", async () => {
  for (const [eventName, action, state] of [
    ["pull_request_target", "edited", "open"],
    ["pull_request_target", "synchronize", "closed"],
    ["pull_request_review", "submitted", "open"],
  ]) {
    const event = { action, pull_request: { ...pr, state } };
    expect(await run("target", { eventName, event })).toBe("");
  }
});

test("a contributor can request all reviewers on another author's fork PR", async () => {
  for (const [name, body] of [
    ["", "/vstack review"],
    ["vic", "/VIC REVIEW"],
    ["a.b", "/a.b review check\nretries"],
    ["vic", "@vicatnight review"],
  ]) {
    const event = { ...request, comment: { user: contributor, body } };
    expect(await run("target", { event, env: { VSTACK_NAME: name } })).toContain(
      `api_path=/v1\nnumber=3\nbase=${pr.base.sha}\nhead=${pr.head.sha}\n${allReviewers}\n`,
    );
  }
});

test("ignore issues, closed PRs, new inline threads and unrelated commands", async () => {
  expect(await run("target", { event: { ...request, issue: { number: 3 } } })).toBe("");
  expect(await run("target", { target: { ...pr, state: "closed" } })).toBe("");
  expect(
    await run("target", {
      eventName: "pull_request_review_comment",
      event: { ...reply, comment: { body: "new thread" } },
    }),
  ).toBe("");
  expect(await run("target", { event: { ...request, action: "edited" } })).toBe("");
  for (const body of ["/axb review", "/a.b reviewmore", "/a.b fix", "/vstack review"]) {
    const event = { ...request, comment: { user: contributor, body } };
    expect(await run("target", { event, env: { VSTACK_NAME: "a.b" } })).toBe("");
  }
});

test("require an HTTPS base URL and preserve the gateway path", async () => {
  const target = (url: string) => run("target", { env: { OPENAI_BASE_URL: url } });
  expect(await target("https://gateway.example:8443/proxy/v1/")).toContain("api_path=/proxy/v1\n");
  expect(await target("https://gateway.example")).toContain("api_path=/\n");
  for (const url of [
    "",
    "invalid",
    "http://gateway.example",
    "https://user@gateway.example",
    "https://gateway.example/v1/responses/",
    "https://gateway.example/v1?key=test",
    "https://gateway.example/$(echo)",
  ])
    await expect(target(url)).rejects.toThrow();
});

test("route replies only to the reviewer that opened this PR thread", async () => {
  const routeReply = (parent: typeof root) =>
    run("target", { eventName: "pull_request_review_comment", event: reply, parent });

  for (const entry of reviewerMatrix) {
    const parent = { ...root, body: `**vstack/${entry.reviewer}** Check the empty case.` };
    expect(await routeReply(parent)).toContain(`reviewers=${JSON.stringify([entry])}`);
  }
  for (const parent of [
    { ...root, user: { login: "other" } },
    { ...root, body: "Unrelated bot" },
    { ...root, pull_request_url: pr.url + "1" },
  ])
    expect(await routeReply(parent)).toBe("");
});

test("a follow-up stays in the original thread, even on the same PR", async () => {
  const env = { THREAD_ID: "42" };
  const answer = { type: "reply_to_pull_request_review_comment", comment_id: 42, body: "Fixed." };
  const finding = { type: "create_pull_request_review_comment", body: root.body };
  expect(JSON.parse(await run("verify", { items: [answer], env })).items).toEqual([answer]);
  for (const item of [finding, { ...answer, comment_id: 43 }])
    await expect(run("verify", { items: [item], env })).rejects.toThrow("thread");
  await expect(run("verify", { items: [answer] })).rejects.toThrow("thread");
});

test("caller grants the compiled jobs' permissions while Codex stays read-only", async () => {
  const read = async (file: string) =>
    Bun.YAML.parse(await Bun.file(file).text()) as {
      on: Record<string, unknown>;
      jobs: Record<
        string,
        {
          permissions?: Record<string, string>;
          secrets?: Record<string, string>;
          steps?: { env?: Record<string, string> }[];
        }
      >;
    };
  const example = await read(".github/agent.yml");
  const entry = await read(".github/workflows/vstack.yml");
  const reviewer = await read(".github/workflows/reviewer.yml");
  const compiled = await read(".github/workflows/review.lock.yml");
  const required: Record<string, string> = {};
  for (const job of Object.values(compiled.jobs)) {
    for (const [scope, level] of Object.entries(job.permissions ?? {}))
      if (level === "write" || !required[scope]) required[scope] = level;
  }
  expect(required.contents).toBe("read");
  expect(example.on.schedule).toBeUndefined();
  expect(example.on.workflow_dispatch).toMatchObject({
    inputs: { pr: { required: true, type: "number" } },
  });
  expect(Object.values(compiled.jobs.agent.permissions!)).not.toContain("write");
  const policy = compiled.jobs.agent.steps?.find(step => step.env?.CLI_PROXY_POLICY)
    ?.env?.CLI_PROXY_POLICY;
  if (!policy) throw new Error("Missing reviewer CLI proxy policy");
  expect(JSON.parse(policy)["allow-only"]).toMatchObject({
    repos: "all",
    "min-integrity": "none",
  });
  const publisherConfig = compiled.jobs.safe_outputs.steps
    ?.map(step => step.env?.GH_AW_SAFE_OUTPUTS_HANDLER_CONFIG)
    .find(Boolean);
  if (!publisherConfig) throw new Error("Missing safe outputs configuration");
  const handlers = JSON.parse(publisherConfig);
  expect(handlers.create_pull_request_review_comment).toBeDefined();
  expect(handlers.reply_to_pull_request_review_comment).toBeDefined();
  expect(handlers.submit_pull_request_review).toBeUndefined();
  expect(example.on.workflow_run).toEqual({ workflows: ["CI"], types: ["requested"] });
  expect(example.on.pull_request_target).toBeUndefined();
  expect(reviewer.jobs.run.permissions).toEqual(required);
  expect(reviewer.jobs.status.permissions).toEqual(entry.jobs.target.permissions);
  expect(entry.jobs.target.permissions).toEqual({
    contents: "read", "pull-requests": "read", statuses: "write",
  });
  expect(entry.jobs.review.permissions).toEqual({ ...required, statuses: "write" });
  expect(example.jobs.review.permissions).toEqual(entry.jobs.review.permissions);
  expect(reviewer.jobs.run.secrets?.OPENAI_API_KEY).toBe("${{ secrets.OPENAI_API_KEY }}");
  for (const caller of [example, entry]) {
    expect(caller.jobs.review.secrets?.OPENAI_API_KEY).toBe("${{ secrets.OPENAI_API_KEY }}");
  }
});

test("a finding must identify the assigned reviewer before publication", async () => {
  const finding = { type: "create_pull_request_review_comment", body: root.body };
  const output = await run("verify", { items: [finding] });
  const [published] = JSON.parse(output).items;
  expect(published.body).toStartWith(root.body);
  expect(published.body).toContain("gh workflow run agent.yml -R owner/repo -f pr=3");
  expect(published.body).not.toContain("/vstack refresh");
  for (const body of ["Fix this", "**vstack/evidence-checker** Fix this"]) {
    await expect(run("verify", { items: [{ ...finding, body }] })).rejects.toThrow("reviewer");
  }
});

const githubActions = { __typename: "Bot", login: "github-actions" };
function thread(body: string, author = githubActions, isResolved = false) {
  return { isResolved, comments: { nodes: [{ author, body }] } };
}

const refresh = { eventName: "workflow_dispatch", event: { inputs: { pr: "3" } } };
const completed = {
  context: "vstack / review (code quality)",
  state: "FAILURE",
  description: "1 unresolved vstack finding",
  targetUrl: "https://github.com/owner/repo/actions/runs/456",
  creator: { login: "github-actions" },
};

function reviewPage(contexts: unknown[], nodes: unknown[] = [], headRefOid = pr.head.sha) {
  const object = { status: { contexts } };
  const pullRequest = { state: "OPEN", headRefOid, reviewThreads: { nodes } };
  return { data: { repository: { object, pullRequest } } };
}

function checkFindings(
  threadPages: ReturnType<typeof thread>[][],
  previous?: { targetUrl: string },
  env: Record<string, string> = {},
) {
  const contexts = previous ? [{ ...completed, ...previous }] : [];
  const pages = threadPages.map(nodes => reviewPage(contexts, nodes));
  return run("update-review-status", { pages, env: { PR_NUMBER: "3", REVIEWED_HEAD: pr.head.sha, REVIEW_RESULT: "success", ...env } });
}

test("only unresolved vstack roots count, even across pages and commits", async () => {
  const ignored = [
    thread(root.body, { __typename: "User", login: "someone" }),
    thread(root.body, { __typename: "Bot", login: "another-bot" }),
    thread("**vstack/unknown**"),
    thread("Unrelated comment"),
    thread(root.body, githubActions, true),
  ];
  expect(await checkFindings([ignored])).toContain("state=success");
  const head = "c".repeat(40);
  const failure = await checkFindings([ignored, [thread(root.body)]], undefined, { REVIEWED_HEAD: head });
  expect(failure).toContain(`statuses/${head}`);
  expect(failure).toContain("state=failure");
  expect(failure).toContain("1 unresolved vstack finding");
});

test("one open finding fails only its reviewer and a clean rerun clears it", async () => {
  const finding = thread("**vstack/evidence-checker** Missing screenshot.");
  for (const { reviewer, label } of reviewerMatrix) {
    const output = await checkFindings([[finding]], undefined, { REVIEWER: reviewer });
    expect(output).toContain(`context=vstack / review (${label})`);
    expect(output).toContain(reviewer === "evidence-checker" ? "state=failure" : "state=success");
    expect(output.match(/context=/g)).toHaveLength(1);
  }
  const resolved = { ...finding, isResolved: true };
  const rerun = await checkFindings([[resolved]], undefined, { REVIEWER: "evidence-checker" });
  expect(rerun).toContain("state=success");
});

test("an incomplete review reports an error without overwriting a newer run", async () => {
  const newer = { targetUrl: "https://github.com/owner/repo/actions/runs/456" };
  expect(await checkFindings([[]], newer)).toBe("");
  for (const result of ["failure", "cancelled", "skipped"]) {
    const env = { REVIEW_RESULT: result };
    expect(await checkFindings([[]], newer, env)).toBe("");
    const error = await checkFindings([[]], undefined, env);
    expect(error).toContain("state=error");
    expect(error).toContain("context=vstack / review (code quality)");
    expect(error).toContain("/actions/runs/123");
  }
});

test("missing or unknown reviewers cannot publish a status", async () => {
  for (const reviewer of ["", "unknown"])
    await expect(checkFindings([[]], undefined, { REVIEWER: reviewer })).rejects.toThrow("reviewer");
});

test("refresh clears a resolved finding without starting reviewers or replacing the run link", async () => {
  const pages = [reviewPage([completed], [thread(root.body, githubActions, true)])];
  const output = await run("target", { ...refresh, pages, env: { OPENAI_BASE_URL: "" } });
  expect(output).toContain(`statuses/${pr.head.sha}`);
  expect(output).toContain(`context=${completed.context}`);
  expect(output).toContain(`target_url=${completed.targetUrl}`);
  expect(output).toContain("state=success");
  expect(output).toContain("0 unresolved vstack findings");
  expect(output).not.toContain("pending");
  expect(output).not.toContain("reviewers=");
  await expect(run("target", { ...refresh, pages, env: { DENY_STATUS: "true" } })).rejects.toThrow("denied");
});

test("refresh counts reopened threads across pages and updates only changed reviewers", async () => {
  const scope = {
    ...completed,
    context: "vstack / review (pr scope)",
    state: "SUCCESS",
    description: "0 unresolved vstack findings",
  };
  const contexts = [completed, scope];
  const finding = thread("**vstack/pr-scope** Split this.");
  const pages = [reviewPage(contexts, [thread(root.body), finding]), reviewPage(contexts, [finding])];
  const output = await run("target", { ...refresh, pages });
  expect(output).toContain(`context=${scope.context}`);
  expect(output).toContain("state=failure");
  expect(output).toContain("2 unresolved vstack findings");
  expect(output.match(/context=/g)).toHaveLength(1);
});

test("refresh never creates missing results or overwrites pending, errored or unrelated statuses", async () => {
  for (const contexts of [
    [], [{ ...completed, state: "PENDING" }], [{ ...completed, state: "ERROR" }],
    [{ ...completed, creator: { login: "someone" } }], [{ ...completed, targetUrl: null }],
    [{ ...completed, targetUrl: "https://github.com/other/repo/actions/runs/123" }],
  ]) {
    expect(await run("target", { ...refresh, pages: [reviewPage(contexts)] })).toBe("");
  }
  const stale = reviewPage([completed], [], "c".repeat(40));
  expect(await run("target", { ...refresh, pages: [stale] })).toBe("");
  expect(await run("target", { ...refresh, target: { ...pr, state: "closed" } })).toBe("");
});

test("refresh requires a valid PR number and cannot be requested by comment", async () => {
  for (const pr of ["", "3.5", "0", "-1", "3/foo", "1e3", "9007199254740992", undefined]) {
    const event = { inputs: { pr } };
    await expect(run("target", { ...refresh, event })).rejects.toThrow("PR number");
  }
  const event = { ...request, comment: { ...request.comment, body: "/vstack refresh" } };
  expect(await run("target", { event })).toBe("");
});

test("an agent reporting a fix inline does not start another reviewer", async () => {
  const comment = { ...reply.comment, user: { type: "Bot", login: "capy-ai[bot]" }, body: "Fixed in abc123." };
  const event = { ...reply, comment };
  expect(await run("target", { eventName: "pull_request_review_comment", event })).toBe("");
});
