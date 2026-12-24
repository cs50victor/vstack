import { $ } from "bun";

const env = process.env;
const { items, errors } = await Bun.file(env.REVIEW_OUTPUT!).json();
if (!Array.isArray(items) || !items.length || errors?.length)
  throw new Error("Missing or incomplete reviewer output");

let summaries = 0;
for (const item of items) {
  if (typeof item.body !== "string" || !item.body.trim())
    throw new Error("Expected a nonempty review or reply");
  if (env.THREAD_ID !== "0") {
    if (
      items.length !== 1 ||
      item.type !== "reply_to_pull_request_review_comment" ||
      String(item.comment_id) !== env.THREAD_ID
    )
      throw new Error("Expected a single reply to the original thread");
  } else if (
    item.type === "submit_pull_request_review" &&
    (item.event ?? "COMMENT") === "COMMENT"
  ) {
    summaries++;
  } else if (
    item.type !== "create_pull_request_review_comment" ||
    !item.body.startsWith(`**vstack/${env.REVIEWER}**`)
  ) {
    throw new Error("Expected a labeled inline finding or a comment-only review");
  }
}
if (env.THREAD_ID === "0" && (summaries !== 1 || items.length > 6))
  throw new Error("Expected one review summary and up to five findings");

const pr = await $`gh api repos/${env.GITHUB_REPOSITORY}/pulls/${env.PR_NUMBER}`.json();
if (pr.state !== "open" || pr.head.sha !== env.HEAD_SHA || pr.base.sha !== env.BASE_SHA)
  throw new Error("PR changed during review. Request a new review.");
