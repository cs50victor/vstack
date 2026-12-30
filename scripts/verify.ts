import { readFileSync, writeFileSync } from "node:fs";
import { reviewerFromBody } from "./reviewers.ts";

// gh-aw scopes replies to the PR. Keep them in the requested thread within it.
const { THREAD_ID, REVIEW_OUTPUT, REVIEWER, GITHUB_REPOSITORY, PR_NUMBER } = process.env;
const output = JSON.parse(readFileSync(REVIEW_OUTPUT!, "utf8"));
for (const item of output.items) {
  if (item.type === "reply_to_pull_request_review_comment") {
    if (THREAD_ID === "0" || String(item.comment_id) !== THREAD_ID)
      throw new Error("Reply must target the original thread");
  } else if (THREAD_ID !== "0") {
    throw new Error("A thread follow-up must be a reply");
  } else if (item.type === "create_pull_request_review_comment") {
    if (!REVIEWER || reviewerFromBody(item.body) !== REVIEWER)
      throw new Error("Inline findings must start with the assigned reviewer label");
    item.body += `\n\n_After fixing, reply here and resolve the thread. Refresh once per batch with \`gh workflow run agent.yml -R ${GITHUB_REPOSITORY} -f pr=${PR_NUMBER}\`._`;
  }
}

if (THREAD_ID === "0") writeFileSync(REVIEW_OUTPUT!, JSON.stringify(output));
