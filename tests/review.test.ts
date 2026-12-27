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
        OPENAI_BASE_URL: "https://gateway.example/v1/",
        REVIEW_OUTPUT: "result.json",
        THREAD_ID: "0",
        REVIEWER: "code-quality",
        ...data.env,
      },
    });
    if (!result.success) throw new Error(result.stderr.toString());
    const outputs = Bun.file(join(cwd, "outputs"));
    return (await outputs.exists()) ? await outputs.text() : "";
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

const reviewerMatrix = [
  { reviewer: "bug-catcher", label: "bug catcher" },
  { reviewer: "code-quality", label: "code quality" },
  { reviewer: "evidence-checker", label: "evidence checker" },
  { reviewer: "pr-reviewability", label: "PR reviewability" },
];
const allReviewers = `reviewers=${JSON.stringify(reviewerMatrix)}`;

const ci = {
  event: "pull_request",
  head_sha: pr.head.sha,
  head_branch: pr.head.ref,
  head_repository: pr.head.repo,
  pull_requests: [{ number: pr.number }],
};
const compact = { REVIEWER_CHECKS: "true", GITHUB_RUN_ID: "123" };

test("requested PR CI starts one pending status per reviewer, including forks", async () => {
  for (const pull_requests of [ci.pull_requests, []]) {
    const output = await run("target", {
      eventName: "workflow_run",
      event: { action: "requested", workflow_run: { ...ci, pull_requests } },
      target: [pr], env: compact,
    });
    expect(output).toContain(allReviewers);
    expect(output).toContain(`head=${pr.head.sha}`);
    expect(output.match(/state=pending/g)).toHaveLength(reviewerMatrix.length);
    for (const { label } of reviewerMatrix) expect(output).toContain(`context=vstack / review (${label})`);
    expect(output).toContain("/actions/runs/123");
    expect(output).not.toContain("vstack / findings");
  }
});

test("ignore unrelated, stale, closed or ambiguous CI runs", async () => {
  for (const overrides of [
    { event: "push" }, { head_branch: "other" }, { head_repository: { id: 4 } },
    { pull_requests: [{ number: 8 }] }, { head_sha: "d".repeat(40) },
  ]) {
    const event = { action: "requested", workflow_run: { ...ci, ...overrides } };
    expect(await run("target", { eventName: "workflow_run", event, target: [pr], env: compact })).toBe("");
  }
  const event = { action: "requested", workflow_run: { ...ci, pull_requests: [] } };
  for (const target of [[{ ...pr, state: "closed" }], [pr, { ...pr, number: 4 }]]) {
    expect(await run("target", { eventName: "workflow_run", event, target, env: compact })).toBe("");
  }
  expect(await run("target", { eventName: "workflow_run", event: { ...event, action: "completed" }, target: [pr] })).toBe("");
});

test("commands refresh reviewer checks but inline replies leave them alone", async () => {
  expect(await run("target", { env: compact })).toContain("context=vstack / review (bug catcher)");
  const output = await run("target", { eventName: "pull_request_review_comment", event: reply, env: compact });
  expect(output).toContain("code-quality");
  expect(output).not.toContain("state=pending");
  await expect(run("target", { env: { ...compact, DENY_STATUS: "true" } })).rejects.toThrow("denied");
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
    expect(await run("target", { event, env: { VSTACK_NAME: name } })).toBe(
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
  await run("verify", { items: [answer], env });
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
  expect(example.on.workflow_dispatch).toBeUndefined();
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
  expect(reviewer.jobs.status.permissions).toEqual(entry.jobs.findings.permissions);
  expect(entry.jobs.target.permissions).toEqual(entry.jobs.findings.permissions);
  expect(entry.jobs.findings.permissions).toEqual({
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
  await run("verify", { items: [finding] });
  for (const body of ["Fix this", "**vstack/bug-catcher** Fix this"]) {
    await expect(run("verify", { items: [{ ...finding, body }] })).rejects.toThrow("reviewer");
  }
});

const githubActions = { __typename: "Bot", login: "github-actions" };
function thread(body: string, author = githubActions, isResolved = false) {
  return { isResolved, comments: { nodes: [{ author, body }] } };
}

function checkFindings(
  threadPages: ReturnType<typeof thread>[][],
  previous?: { state: string; description: string; targetUrl?: string },
  env: Record<string, string> = {},
) {
  const object = { status: previous ? { context: previous } : null };
  const pages = threadPages.map((nodes) => {
    const pullRequest = { state: "OPEN", reviewThreads: { nodes } };
    return { data: { repository: { object, pullRequest } } };
  });
  return run("update-review-status", { pages, env: { PR_NUMBER: "3", REVIEWED_HEAD: pr.head.sha, ...env } });
}

test("only unresolved vstack roots count, even across pages and commits", async () => {
  const ignored = [
    thread(root.body, { __typename: "User", login: "someone" }),
    thread(root.body, { __typename: "Bot", login: "another-bot" }),
    thread("**vstack/unknown**"),
    thread("Unrelated comment"),
    thread(root.body, githubActions, true),
  ];
  const completed = { REVIEWS_COMPLETE: "true" };
  expect(await checkFindings([ignored], undefined, completed)).toContain("state=success");

  const finding = thread("**vstack/pr-reviewability** Split this change.");
  const failure = await checkFindings([ignored, [finding]], undefined, completed);
  expect(failure).toContain(`statuses/${pr.head.sha}`);
  expect(failure).toContain("context=vstack / findings");
  expect(failure).toContain("state=failure");
  expect(failure).toContain("1 unresolved vstack finding");
});

test("a reviewer can fail early, but only the completed review can turn the status green", async () => {
  const failed = { state: "FAILURE", description: "1 unresolved vstack finding" };
  const passed = { state: "SUCCESS", description: "0 unresolved vstack findings" };
  const open = thread(root.body);
  const resolved = { ...open, isResolved: true };
  const completed = { REVIEWS_COMPLETE: "true" };
  expect(await checkFindings([[open]])).toContain("state=failure");
  expect(await checkFindings([[open]], failed)).toBe("");
  expect(await checkFindings([[open, open]], failed)).toContain("2 unresolved");
  expect(await checkFindings([[resolved]], failed)).toBe("");
  expect(await checkFindings([[resolved]], failed, completed)).toContain("state=success");
  expect(await checkFindings([[resolved, open]], undefined, completed)).toContain("state=failure");
  expect(await checkFindings([[open]], passed)).toContain("state=failure");
  expect(await checkFindings([[]])).toBe("");
  const reviewedHead = "c".repeat(40);
  const failure = await checkFindings([[open]], undefined, { REVIEWED_HEAD: reviewedHead });
  expect(failure).toContain(`statuses/${reviewedHead}`);
});

test("reviewer checks follow their own open threads and the final job result", async () => {
  const other = thread("**vstack/bug-catcher** Check this.");
  const success = { ...compact, REVIEW_RESULT: "success" };
  const clean = await checkFindings([[other]], undefined, success);
  expect(clean).toContain("context=vstack / review (code quality)");
  expect(clean).toContain("state=success");
  expect(clean).not.toContain("vstack / findings");
  const findings = await checkFindings([[other], [thread(root.body)]], undefined, success);
  expect(findings).toContain("state=failure");
  expect(findings).toContain("1 unresolved");
  const newer = { state: "PENDING", description: "Review in progress", targetUrl: "https://github.com/owner/repo/actions/runs/456" };
  expect(await checkFindings([[]], newer, success)).toBe("");
  for (const result of ["failure", "cancelled", "skipped"]) {
    const error = await checkFindings([[]], undefined, { ...compact, REVIEW_RESULT: result });
    expect(error).toContain("state=error");
    expect(error).toContain("/actions/runs/123");
  }
});
