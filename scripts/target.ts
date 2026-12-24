import { appendFileSync } from "node:fs";
import { $ } from "bun";

const env = process.env;
const event = await Bun.file(env.GITHUB_EVENT_PATH!).json();
const { repository, sender, comment, issue, pull_request } = event;
const owner = repository.owner;
if (owner.type !== "User" || sender.id !== owner.id || comment.user.id !== owner.id)
  process.exit(0);

const number = issue?.pull_request ? issue.number : pull_request?.number;
if (!Number.isSafeInteger(number)) process.exit(0);

let reviewers = ["bug-catcher", "code-quality", "evidence-checker"];
const pulls = `repos/${env.GITHUB_REPOSITORY}/pulls`;
if (issue) {
  const name = RegExp.escape(env.VSTACK_NAME || "vstack");
  if (!new RegExp(`^(?:@vicatnight|/${name}) review(?:\\s|$)`, "i").test(comment.body))
    process.exit(0);
} else {
  const id = comment.in_reply_to_id;
  if (!Number.isSafeInteger(id)) process.exit(0);
  const root = await $`gh api ${pulls}/comments/${id}`.json();
  if (root.user.login !== "github-actions[bot]" || root.pull_request_url !== pull_request.url)
    process.exit(0);
  reviewers = reviewers.filter((role) => root.body.startsWith(`**vstack/${role}**`));
  if (!reviewers.length) process.exit(0);
}

const pr = await $`gh api ${pulls}/${number}`.json();
if (
  pr.state !== "open" ||
  pr.user.id !== owner.id ||
  pr.head.repo?.id !== repository.id ||
  pr.head.ref === repository.default_branch ||
  pr.head.ref === pr.base.ref
)
  process.exit(0);

// Never silently fall back to the public OpenAI endpoint with a proxy key.
const base = env.OPENAI_BASE_URL;
if (!base) throw new Error("Set the OPENAI_BASE_URL Actions variable");
const url = new URL(base);
if (
  !/^https:\/\/[a-z0-9.-]+(:[0-9]+)?(\/[a-z0-9._~-]+)*\/?$/i.test(base) ||
  /\/responses\/?$/.test(url.pathname)
)
  throw new Error("Use an HTTPS base URL without credentials, query, fragment or /responses");

appendFileSync(
  env.GITHUB_OUTPUT!,
  [
    `api_path=${url.pathname.replace(/\/$/, "") || "/"}`,
    `number=${number}`,
    `base=${pr.base.sha}`,
    `head=${pr.head.sha}`,
    `reviewers=${JSON.stringify(reviewers)}`,
    "",
  ].join("\n"),
);
