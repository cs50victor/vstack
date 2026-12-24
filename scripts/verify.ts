import { file } from "bun";
import { reviewerFromBody } from "./reviewers";

// gh-aw scopes replies to the PR. Keep them in the requested thread within it.
const { THREAD_ID, REVIEW_OUTPUT, REVIEWER } = process.env;
const { items } = await file(REVIEW_OUTPUT!).json();
for (const item of items) {
  if (item.type === "reply_to_pull_request_review_comment") {
    if (THREAD_ID === "0" || String(item.comment_id) !== THREAD_ID)
      throw new Error("Reply must target the original thread");
  } else if (THREAD_ID !== "0") {
    throw new Error("A thread follow-up must be a reply");
  } else if (item.type === "create_pull_request_review_comment") {
    if (!REVIEWER || reviewerFromBody(item.body) !== REVIEWER)
      throw new Error("Inline findings must start with the assigned reviewer label");
  }
}
