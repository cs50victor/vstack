import { appendFileSync } from "node:fs";
import { $ } from "bun";
import { allReviewers, reviewerFromBody } from "./reviewers";

const env = process.env;
const event = await Bun.file(env.GITHUB_EVENT_PATH!).json();
const pullsApi = `repos/${env.GITHUB_REPOSITORY}/pulls`;

function isReviewCommand(body: string) {
  const [mention, command] = body.toLowerCase().split(/\s+/, 2);
  const name = (env.VSTACK_NAME || "vstack").toLowerCase();
  return command === "review" && (mention === `/${name}` || mention === "@vicatnight");
}

async function reviewersForEvent() {
  switch (env.GITHUB_EVENT_NAME) {
    case "pull_request":
    case "pull_request_target":
      return ["opened", "reopened", "synchronize"].includes(event.action) ? allReviewers : [];

    case "issue_comment":
      if (event.action !== "created" || !event.issue?.pull_request) return [];
      return isReviewCommand(event.comment.body) ? allReviewers : [];

    case "pull_request_review_comment": {
      const rootCommentId = event.comment.in_reply_to_id;
      if (event.action !== "created" || !Number.isSafeInteger(rootCommentId)) return [];
      const rootComment = await $`gh api ${pullsApi}/comments/${rootCommentId}`.json();
      if (rootComment.user.login !== "github-actions[bot]") return [];
      if (rootComment.pull_request_url !== event.pull_request.url) return [];
      const reviewer = reviewerFromBody(rootComment.body);
      return reviewer ? [reviewer] : [];
    }

    default:
      return [];
  }
}

// gh-aw passes the host through a shell command and routes the path separately.
function gatewayPath(baseUrl: string) {
  if (!/^https:\/\/[a-z0-9.-]+(:\d+)?(\/[a-z0-9._~/-]*)?$/i.test(baseUrl))
    throw new Error("Set OPENAI_BASE_URL to an HTTPS base URL such as https://gateway.example/v1");
  const path = new URL(baseUrl).pathname.replace(/\/+$/, "") || "/";
  if (path.endsWith("/responses")) throw new Error("Omit /responses from OPENAI_BASE_URL");
  return path;
}

const pullRequestNumber = event.pull_request?.number ?? event.issue?.number;
if (!Number.isSafeInteger(pullRequestNumber)) process.exit(0);

const reviewers = await reviewersForEvent();
if (!reviewers.length) process.exit(0);
const matrix = reviewers.map(reviewer => ({
  reviewer,
  label: reviewer.replace(/^pr-/, "PR-").replaceAll("-", " "),
}));

// Top-level comments carry only an issue and a link to the pull request.
const pullRequest = event.pull_request ?? (await $`gh api ${pullsApi}/${pullRequestNumber}`.json());
if (pullRequest.state !== "open") process.exit(0);

appendFileSync(
  env.GITHUB_OUTPUT!,
  [
    `api_path=${gatewayPath(env.OPENAI_BASE_URL ?? "")}`,
    `number=${pullRequest.number}`,
    `base=${pullRequest.base.sha}`,
    `head=${pullRequest.head.sha}`,
    `reviewers=${JSON.stringify(matrix)}`,
    "",
  ].join("\n"),
);
