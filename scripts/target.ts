import { appendFileSync } from "node:fs";
import { $ } from "bun";

const env = process.env;
const { comment, issue, pull_request } = await Bun.file(env.GITHUB_EVENT_PATH!).json();

const number = issue?.pull_request ? issue.number : pull_request?.number;
if (!Number.isSafeInteger(number)) process.exit(0);

let reviewers = ["bug-catcher", "code-quality", "evidence-checker"];
const pulls = `repos/${env.GITHUB_REPOSITORY}/pulls`;
if (issue) {
  const name = RegExp.escape(env.VSTACK_NAME || "vstack");
  if (!new RegExp(`^(?:@vicatnight|/${name}) review(?:\\s|$)`, "i").test(comment.body))
    process.exit(0);
} else {
  const id = comment?.in_reply_to_id;
  if (!Number.isSafeInteger(id)) process.exit(0);
  const root = await $`gh api ${pulls}/comments/${id}`.json();
  if (root.user.login !== "github-actions[bot]" || root.pull_request_url !== pull_request.url)
    process.exit(0);
  reviewers = reviewers.filter((role) => root.body.startsWith(`**vstack/${role}**`));
  if (!reviewers.length) process.exit(0);
}

const pr = await $`gh api ${pulls}/${number}`.json();
if (pr.state !== "open") process.exit(0);

// gh-aw passes the host through a shell command and routes the path separately.
const base = env.OPENAI_BASE_URL ?? "";
if (!/^https:\/\/[a-z0-9.-]+(:\d+)?(\/[a-z0-9._~/-]*)?$/i.test(base))
  throw new Error("Set OPENAI_BASE_URL to an HTTPS base URL such as https://gateway.example/v1");
const path = new URL(base).pathname.replace(/\/+$/, "") || "/";
if (path.endsWith("/responses")) throw new Error("Omit /responses from OPENAI_BASE_URL");

appendFileSync(
  env.GITHUB_OUTPUT!,
  [
    `api_path=${path}`,
    `number=${number}`,
    `base=${pr.base.sha}`,
    `head=${pr.head.sha}`,
    `reviewers=${JSON.stringify(reviewers)}`,
    "",
  ].join("\n"),
);
