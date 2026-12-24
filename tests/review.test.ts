import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const owner = { type: "User", id: 1 };
const repository = { owner, id: 2, default_branch: "main" };
const pr = {
  number: 3,
  url: "https://api.github.com/repos/owner/repo/pulls/3",
  state: "open",
  user: owner,
  head: { repo: repository, ref: "feature", sha: "a".repeat(40) },
  base: { ref: "main", sha: "b".repeat(40) },
};
const request = {
  repository,
  sender: owner,
  comment: { user: owner, body: "/vstack review" },
  issue: { number: 3, pull_request: {} },
};
const reply = {
  repository,
  sender: owner,
  comment: { user: owner, body: "What if the input is empty?", in_reply_to_id: 42 },
  pull_request: pr,
};
const root = {
  user: { login: "github-actions[bot]" },
  body: "**vstack/code-quality** Simplify this branch.",
  pull_request_url: pr.url,
};

async function run(
  job: "target" | "verify",
  data: {
    event?: unknown;
    parent?: unknown;
    target?: unknown;
    items?: unknown[];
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
    };
    for (const [name, value] of Object.entries(files))
      await Bun.write(join(cwd, name + ".json"), JSON.stringify(value));

    const result = Bun.spawnSync([process.execPath, join(process.cwd(), "scripts", job + ".ts")], {
      cwd,
      env: {
        PATH: `${process.cwd()}/tests/fixtures:${process.env.PATH}`,
        GITHUB_EVENT_PATH: "event.json",
        GITHUB_OUTPUT: "outputs",
        GITHUB_REPOSITORY: "owner/repo",
        OPENAI_BASE_URL: "https://gateway.example/v1",
        PR_NUMBER: "3",
        HEAD_SHA: pr.head.sha,
        BASE_SHA: pr.base.sha,
        REVIEW_OUTPUT: "result.json",
        REVIEWER: "bug-catcher",
        THREAD_ID: "0",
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

test("review commands select all three reviewers on the same revision", async () => {
  for (const [name, body] of [
    ["", "/vstack review"],
    ["a.b", "/a.b review check\nretries"],
    ["vic", "@vicatnight review"],
  ]) {
    const event = { ...request, comment: { user: owner, body } };
    expect(await run("target", { event, env: { VSTACK_NAME: name } })).toBe(
      `api_path=/v1\nnumber=3\nbase=${pr.base.sha}\nhead=${pr.head.sha}\nreviewers=["bug-catcher","code-quality","evidence-checker"]\n`,
    );
  }
  for (const body of ["/axb review", "/a.b reviewmore", "/a.b fix", "/vstack review"]) {
    const event = { ...request, comment: { user: owner, body } };
    expect(await run("target", { event, env: { VSTACK_NAME: "a.b" } })).toBe("");
  }
});

test("ignore issues, other users, forks, closed PRs and protected heads", async () => {
  for (const event of [
    { ...request, issue: { number: 3 } },
    { ...request, sender: { id: 5 } },
    { ...reply, comment: { ...reply.comment, user: { id: 5 } } },
    { ...request, repository: { ...repository, owner: { ...owner, type: "Organization" } } },
    { ...reply, comment: { user: owner, body: "a new thread" } },
  ])
    expect(await run("target", { event })).toBe("");
  for (const target of [
    { ...pr, user: { id: 5 } },
    { ...pr, state: "closed" },
    { ...pr, head: { ...pr.head, repo: { id: 6 } } },
    { ...pr, head: { ...pr.head, repo: null } },
    { ...pr, head: { ...pr.head, ref: "main" } },
    { ...pr, base: { ...pr.base, ref: "feature" } },
  ])
    expect(await run("target", { target })).toBe("");
});

test("refuse missing or unsafe custom endpoints", async () => {
  for (const url of [
    "",
    "http://gateway.example",
    "https://user@gateway.example",
    "https://gateway.example/v1/responses",
    "https://gateway.example/v1?key=test",
  ])
    await expect(run("target", { env: { OPENAI_BASE_URL: url } })).rejects.toThrow();
});

test("only the reviewer that opened this bot thread gets a follow-up", async () => {
  expect(await run("target", { event: reply })).toContain('reviewers=["code-quality"]');
  for (const parent of [
    { ...root, user: { login: "other" } },
    { ...root, body: "**vstack/security** Old finding." },
    { ...root, body: "Unrelated bot" },
    { ...root, pull_request_url: pr.url + "1" },
  ])
    expect(await run("target", { event: reply, parent })).toBe("");
});

const finding = {
  type: "create_pull_request_review_comment",
  body: "**vstack/bug-catcher** Check the empty case.",
  path: "file.ts",
  line: 1,
};
const summary = {
  type: "submit_pull_request_review",
  event: "COMMENT",
  body: "Checked the new code.",
};
const answer = {
  type: "reply_to_pull_request_review_comment",
  comment_id: 42,
  body: "An empty array returns zero.",
};

test("evidence findings route replies only to the evidence checker", async () => {
  const evidence = {
    ...finding,
    body: "**vstack/evidence-checker** The retry test only exercises success.",
  };
  const parent = { ...root, body: evidence.body };
  await run("verify", { items: [evidence, summary], env: { REVIEWER: "evidence-checker" } });
  expect(await run("target", { event: reply, parent })).toContain('reviewers=["evidence-checker"]');
});

test("reject stale or incomplete reviews, approvals and wrong reviewer labels", async () => {
  const items = [finding, summary];
  await run("verify", { items });
  await run("verify", { items: [summary] });
  for (const target of [
    { ...pr, state: "closed" },
    { ...pr, head: { sha: "new" } },
    { ...pr, base: { sha: "new" } },
  ])
    await expect(run("verify", { items, target })).rejects.toThrow("PR changed");
  for (const invalid of [
    [],
    [finding],
    [summary, summary],
    [{ ...summary, event: "APPROVE" }],
    [{ ...summary, body: "" }],
    [answer],
    [{ ...finding, body: root.body }, summary],
  ])
    await expect(run("verify", { items: invalid })).rejects.toThrow();
});

test("allow one answer to the original root only", async () => {
  const env = { THREAD_ID: "42" };
  await run("verify", { items: [answer], env });
  for (const items of [[summary], [answer, answer], [{ ...answer, comment_id: 43 }]])
    await expect(run("verify", { items, env })).rejects.toThrow("original thread");
});
