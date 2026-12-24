import { $ } from "bun";
import { reviewerFromBody } from "./reviewers";

const { GITHUB_REPOSITORY, PR_NUMBER, REVIEWED_HEAD } = process.env;
const [owner, repo] = GITHUB_REPOSITORY!.split("/");
const context = "vstack / findings";

const query = `
  query($owner: String!, $repo: String!, $number: Int!, $context: String!, $endCursor: String) {
    repository(owner: $owner, name: $repo) {
      pullRequest(number: $number) {
        state
        commits(last: 1) {
          nodes { commit { oid status { context(name: $context) { state description } } } }
        }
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
    reviewerFromBody(root.body) !== undefined
  );
}

async function refreshFindings(number: string) {
  const pages = await $`gh api graphql --paginate --slurp \
    -f query=${query} -f owner=${owner} -f repo=${repo} \
    -F number=${number} -f context=${context}`.json();
  const pullRequest = pages[0].data.repository.pullRequest;
  if (pullRequest.state !== "OPEN") return;

  const { oid, status } = pullRequest.commits.nodes[0].commit;
  const previous = status?.context;
  let count = 0;
  for (const page of pages) {
    const threads: ReviewThread[] = page.data.repository.pullRequest.reviewThreads.nodes;
    count += threads.filter(isOpenFinding).length;
  }

  // A scheduled scan must never certify an unreviewed commit just because it has no threads.
  if (!count && !previous && oid !== REVIEWED_HEAD) return;

  const state = count ? "failure" : "success";
  const description = `${count} unresolved vstack finding${count === 1 ? "" : "s"}`;
  if (previous?.state === state.toUpperCase() && previous.description === description) return;

  console.log(`PR #${number} at ${oid}: ${description}`);
  const filesUrl = `https://github.com/${GITHUB_REPOSITORY}/pull/${number}/files`;
  await $`gh api repos/${GITHUB_REPOSITORY}/statuses/${oid} --silent \
    -f state=${state} -f context=${context} -f description=${description} -f target_url=${filesUrl}`;
}

if (PR_NUMBER) {
  await refreshFindings(PR_NUMBER);
} else {
  const openPulls = $`gh api --paginate repos/${GITHUB_REPOSITORY}/pulls?per_page=100 --jq '.[].number'`;
  for await (const number of openPulls.lines()) {
    if (number) await refreshFindings(number);
  }
}
