import { $ } from "bun";
import { postStatus, reviewContext, runUrl } from "./reviewer-status";
import { reviewerFromBody } from "./reviewers";

const { GITHUB_REPOSITORY, PR_NUMBER, REVIEWED_HEAD, REVIEWS_COMPLETE } = process.env;
const [owner, repo] = GITHUB_REPOSITORY!.split("/");
const reviewer = process.env.REVIEWER_CHECKS === "true" ? process.env.REVIEWER : undefined;
const context = reviewer ? reviewContext(reviewer) : "vstack / findings";

const query = `
  query($owner: String!, $repo: String!, $number: Int!, $head: GitObjectID!, $context: String!, $endCursor: String) {
    repository(owner: $owner, name: $repo) {
      object(oid: $head) {
        ... on Commit { status { context(name: $context) { state description targetUrl } } }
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
  const label = root && reviewerFromBody(root.body);
  return (
    !thread.isResolved &&
    root?.author?.__typename === "Bot" &&
    root.author.login === "github-actions" &&
    label !== undefined &&
    (!reviewer || reviewer === label)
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
  if (reviewer && previous?.targetUrl && previous.targetUrl !== runUrl) return;
  if (reviewer && process.env.REVIEW_RESULT !== "success") {
    await postStatus(head, context, "error", "Review did not complete");
    return;
  }
  let count = 0;
  for (const page of pages) {
    const threads: ReviewThread[] = page.data.repository.pullRequest.reviewThreads.nodes;
    count += threads.filter(isOpenFinding).length;
  }

  // Only the final job may clear the legacy aggregate status.
  if (!reviewer && !count && REVIEWS_COMPLETE !== "true") return;

  const state = count ? "failure" : "success";
  const description = `${count} unresolved vstack finding${count === 1 ? "" : "s"}`;
  if (!reviewer && previous?.state === state.toUpperCase() && previous.description === description) return;

  console.log(`PR #${number} at ${head}: ${description}`);
  const filesUrl = `https://github.com/${GITHUB_REPOSITORY}/pull/${number}/files`;
  await postStatus(head, context, state, description, reviewer ? runUrl : filesUrl);
}

if (!PR_NUMBER || !REVIEWED_HEAD) throw new Error("Missing PR number or reviewed commit");
await refreshFindings(PR_NUMBER, REVIEWED_HEAD);
