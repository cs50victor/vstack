import { $ } from "bun";
import { postStatus, reviewContext, runUrl } from "./reviewer-status";
import { allReviewers, reviewerFromBody } from "./reviewers";

const { GITHUB_REPOSITORY, PR_NUMBER, REVIEWED_HEAD, REVIEWER, REVIEW_RESULT } = process.env;
const [owner, repo] = GITHUB_REPOSITORY!.split("/");
if (!REVIEWER || !allReviewers.includes(REVIEWER)) throw new Error("Missing or unknown reviewer");
const context = reviewContext(REVIEWER);

const query = `
  query($owner: String!, $repo: String!, $number: Int!, $head: GitObjectID!, $context: String!, $endCursor: String) {
    repository(owner: $owner, name: $repo) {
      object(oid: $head) {
        ... on Commit { status { context(name: $context) { targetUrl } } }
      }
      pullRequest(number: $number) {
        state
        reviewThreads(first: 100, after: $endCursor) {
          pageInfo { hasNextPage endCursor }
          nodes {
            isResolved
            comments(first: 1) { nodes { author { __typename login } body } }
          }
        }
      }
    }
  }
`;

type ReviewThread = {
  isResolved: boolean;
  comments: { nodes: { author: { __typename: string; login: string } | null; body: string }[] };
};

function isOpenFinding(thread: ReviewThread): boolean {
  const root = thread.comments.nodes[0];
  return (
    !thread.isResolved &&
    root?.author?.__typename === "Bot" &&
    root.author.login === "github-actions" &&
    reviewerFromBody(root.body) === REVIEWER
  );
}

async function refreshFindings(number: string, head: string) {
  const pages = await $`gh api graphql --paginate --slurp \
    -f query=${query} -f owner=${owner} -f repo=${repo} \
    -F number=${number} -f head=${head} -f context=${context}`.json();
  const repository = pages[0].data.repository;
  if (repository.pullRequest.state !== "OPEN") return;

  const previous = repository.object?.status?.context;
  // A newer manual run can own the same reviewer status on this commit.
  if (previous?.targetUrl && previous.targetUrl !== runUrl) return;
  if (REVIEW_RESULT !== "success") {
    await postStatus(head, context, "error", "Review did not complete");
    return;
  }
  let count = 0;
  for (const page of pages) {
    const threads: ReviewThread[] = page.data.repository.pullRequest.reviewThreads.nodes;
    count += threads.filter(isOpenFinding).length;
  }

  const state = count ? "failure" : "success";
  const description = `${count} unresolved vstack finding${count === 1 ? "" : "s"}`;

  console.log(`PR #${number} at ${head}: ${description}`);
  await postStatus(head, context, state, description);
}

if (!PR_NUMBER || !REVIEWED_HEAD) throw new Error("Missing PR number or reviewed commit");
await refreshFindings(PR_NUMBER, REVIEWED_HEAD);
