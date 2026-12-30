import { expect, test } from "bun:test";
import { chmodSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const head = "a".repeat(40);
const base = "b".repeat(40);
const pr = { number: 8, state: "open", head: { sha: head, ref: "work", repo: { id: 2 } }, base: { sha: base } };
const finding = { path: "a.ts", line: 2, body: "Missing bounds check" };
const clean = JSON.stringify({ complete: true, findings: [] });
const report = JSON.stringify({ complete: true, findings: [finding] });

test("only the publisher can review; three independent jobs use the same read-only contract", async () => {
  const workflow = async (name: string) => Bun.YAML.parse(await Bun.file(`.github/workflows/${name}.yml`).text()) as any;
  const { jobs } = await workflow("pullfrog-specialists");
  const reviewer = (await workflow("pullfrog-reviewer")).jobs.review;
  const agent = reviewer.steps.find((step: any) => step.id === "agent");
  expect(agent.env.GH_TOKEN).toBe("${{ github.token }}");
  expect(agent.with).toMatchObject({ push: "disabled", shell: "restricted" });
  expect(JSON.parse(agent.with.output_schema).required).toEqual(["complete", "findings"]);
  expect(reviewer["timeout-minutes"]).toBe(10);
  for (const name of ["quality", "evidence", "scope"]) {
    expect(jobs[name].needs).toBe("target");
    expect(jobs[name].permissions).toEqual(reviewer.permissions);
    expect(jobs[name].permissions["pull-requests"]).toBe("read");
    expect(jobs[name].uses).toBe("./.github/workflows/pullfrog-reviewer.yml");
  }
  expect(jobs.publish.needs).toEqual(["target", "quality", "evidence", "scope"]);
  expect(jobs.publish.permissions["pull-requests"]).toBe("write");
  expect(jobs.publish.permissions["id-token"]).toBeUndefined();
});

async function run(options: { target?: boolean; stale?: boolean; superseded?: boolean; reject?: boolean; prior?: boolean; scope?: string } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), "specialists-"));
  const reviews: any[] = [];
  const server = Bun.serve({
    hostname: "127.0.0.1", port: 0,
    async fetch(request) {
      expect(new URL(request.url).pathname).toBe("/repos/o/r/pulls/8/reviews");
      reviews.push(await request.json());
      return new Response("", { status: options.reject ? 422 : 200 });
    },
  });
  try {
    const statuses = ["code quality", "evidence checker", "pr scope"].map(role => ({
      context: `vstack / review (${role})`, target_url: `https://github.com/o/r/actions/runs/${options.superseded ? 20 : 10}`,
    }));
    const prior = { ...finding, body: `**vstack/code-quality** ${finding.body}`, user: { login: "github-actions[bot]" }, commit_id: head };
    const api = {
      [`repos/o/r/commits/${head}/pulls`]: [[pr]],
      "repos/o/r/pulls/8": options.stale ? { ...pr, head: { sha: base } } : pr,
      "repos/o/r/pulls/8/comments": [options.prior ? [prior] : []],
      [`repos/o/r/commits/${head}/status?per_page=100`]: { statuses },
      graphql: [{ data: { repository: {
        pullRequest: { state: "OPEN", headRefOid: head, reviewThreads: { nodes: [] } },
        object: { status: { contexts: [] } },
      } } }],
    };
    await Bun.write(join(cwd, "api.json"), JSON.stringify(api));
    await Bun.write(join(cwd, "gh"), `#!/usr/bin/env bash
set -eu
case "$2" in
  repos/o/r/statuses/*) echo "$*" >> statuses ;;
  *) jq -ce --arg path "$2" '.[$path]' api.json ;;
esac
`);
    chmodSync(join(cwd, "gh"), 0o755);
    await Bun.write(join(cwd, "event"), JSON.stringify({ action: "requested", workflow_run: {
      event: "pull_request", head_repository: pr.head.repo, head_sha: head, head_branch: "work", pull_requests: [],
    } }));
    const job = options.target ? "target" : "publish-pullfrog";
    const proc = Bun.spawn([process.execPath, join(process.cwd(), `scripts/${job}.ts`)], {
      cwd, stdout: "pipe", stderr: "pipe",
      env: {
        PATH: `${cwd}:${process.env.PATH}`, GITHUB_API_URL: server.url.origin, GITHUB_REPOSITORY: "o/r",
        GITHUB_RUN_ID: "10", GITHUB_EVENT_NAME: "workflow_run", GITHUB_EVENT_PATH: "event", GITHUB_OUTPUT: "output",
        VSTACK_ENGINE: "pullfrog", PR_NUMBER: "8", REVIEWED_HEAD: head, REVIEWED_BASE: base,
        QUALITY: report, EVIDENCE: report, SCOPE: options.scope ?? clean,
      },
    });
    const code = await proc.exited;
    const read = async (file: string) => Bun.file(join(cwd, file)).text().catch(() => "");
    return { code, reviews, statuses: await read("statuses"), output: await read("output") };
  } finally {
    server.stop(true);
    rmSync(cwd, { recursive: true, force: true });
  }
}

test("fork CI selects three distinct pinned prompts without gateway settings", async () => {
  const { code, output, statuses } = await run({ target: true });
  expect(code).toBe(0);
  const prompts = JSON.parse(output.split("prompts=")[1]);
  expect(Object.keys(prompts)).toEqual(["code-quality", "evidence-checker", "pr-scope"]);
  for (const [role, prompt] of Object.entries(prompts)) {
    expect(prompt).toContain(`as ${role}`);
    expect(prompt).toContain(head);
    expect(prompt).toContain(base);
    expect(prompt).not.toContain("{{");
  }
  expect(statuses.match(/state=pending/g)).toHaveLength(3);
});

test("one commit-bound publication deduplicates both agents and previous reviews", async () => {
  const result = await run();
  expect(result.code).toBe(0);
  expect(result.reviews).toEqual([{ commit_id: head, event: "COMMENT", comments: [
    { ...finding, body: "**vstack/code-quality** Missing bounds check" },
  ] }]);
  expect((await run({ prior: true })).reviews).toEqual([]);
});

test("newer runs and stale heads suppress publication and status writes", async () => {
  for (const option of [{ stale: true }, { superseded: true }]) {
    const result = await run(option);
    expect(result.code).toBe(0);
    expect(result.reviews).toHaveLength(0);
    expect(result.statuses).toBe("");
  }
});

test("incomplete agents cannot pass and rejected publication errors all checks", async () => {
  for (const scope of ["", "bad", '{"complete":false,"findings":[]}', '{"complete":true,"findings":[null]}']) {
    const result = await run({ scope });
    expect(result.code).not.toBe(0);
    expect(result.statuses.match(/state=error/g)).toHaveLength(1);
    expect(result.statuses).toContain("context=vstack / review (pr scope)");
  }
  const rejected = await run({ reject: true });
  expect(rejected.code).not.toBe(0);
  expect(rejected.statuses.match(/state=error/g)).toHaveLength(3);
});
