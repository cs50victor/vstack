import { file } from "bun";

// gh-aw scopes replies to the PR. Keep them in the requested thread within it.
const { THREAD_ID, REVIEW_OUTPUT } = process.env;
const { items } = await file(REVIEW_OUTPUT!).json();
for (const item of items) {
  if (item.type === "reply_to_pull_request_review_comment") {
    if (THREAD_ID === "0" || String(item.comment_id) !== THREAD_ID)
      throw new Error("Reply must target the original thread");
  } else if (THREAD_ID !== "0") {
    throw new Error("A thread follow-up must be a reply");
  }
}
