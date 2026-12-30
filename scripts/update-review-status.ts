import { github } from "./github.ts";
import { postStatus, reviewContext, runsUrl, runUrl } from "./reviewer-status.ts";
import { allReviewers, reviewerFromBody } from "./reviewers.ts";

const [owner, repo] = process.env.GITHUB_REPOSITORY!.split("/");

const query = `
  query($owner: String!, $repo: String!, $number: Int!, $head: GitObjectID!, $endCursor: String) {
    repository(owner: $owner, name: $repo) {
      object(oid: $head) {
        ... on Commit { status { contexts { context state description targetUrl creator { login } } } }
      }
      pullRequest(number: $number) {
        state headRefOid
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

type Status = {
  context: string;
  state: string;
  description: string | null;
  targetUrl: string | null;
  creator: { login: string } | null;
};

type Update = { kind: "refresh" } | { kind: "review"; reviewer: string; result: string | undefined };

export async function updateReviewStatus(number: string | number, head: string, update: Update) {
  const pages = await github("graphql", "--paginate", "--slurp",
    "-f", `query=${query}`, "-f", `owner=${owner}`, "-f", `repo=${repo}`,
    "-F", `number=${number}`, "-f", `head=${head}`);
  const repository = pages.at(-1).data.repository;
  if (repository.pullRequest.state !== "OPEN") return;
  if (update.kind === "refresh" && repository.pullRequest.headRefOid !== head) return;

  const counts = new Map<string, number>();
  for (const page of pages) {
    const threads: ReviewThread[] = page.data.repository.pullRequest.reviewThreads.nodes;
    for (const thread of threads) {
      const root = thread.comments.nodes[0];
      if (thread.isResolved || root?.author?.__typename !== "Bot" || root.author.login !== "github-actions") continue;
      const reviewer = reviewerFromBody(root.body);
      if (reviewer) counts.set(reviewer, (counts.get(reviewer) ?? 0) + 1);
    }
  }

  const statuses: Status[] = repository.object?.status?.contexts ?? [];
  const reviewers = update.kind === "refresh" ? allReviewers : [update.reviewer];
  for (const reviewer of reviewers) {
    const context = reviewContext(reviewer);
    const previous = statuses.find(status => status.context === context);
    let targetUrl = runUrl;
    if (update.kind === "refresh") {
      if (previous?.state !== "SUCCESS" && previous?.state !== "FAILURE") continue;
      if (previous.creator?.login !== "github-actions" || !previous.targetUrl?.startsWith(runsUrl)) continue;
      targetUrl = previous.targetUrl;
    } else {
      // A newer manual run can own the same reviewer status on this commit.
      if (previous?.targetUrl && previous.targetUrl !== runUrl) return;
      if (update.result !== "success") {
        await postStatus(head, context, "error", "Review did not complete");
        return;
      }
    }

    const count = counts.get(reviewer) ?? 0;
    const state = count ? "failure" : "success";
    const description = `${count} unresolved vstack finding${count === 1 ? "" : "s"}`;
    if (update.kind === "refresh" && previous?.state === state.toUpperCase() && previous.description === description)
      continue;
    console.log(`PR #${number} at ${head}: ${context}: ${description}`);
    await postStatus(head, context, state, description, targetUrl);
  }
}

if (import.meta.main) {
  const { PR_NUMBER, REVIEWED_HEAD, REVIEWER, REVIEW_RESULT } = process.env;
  if (!REVIEWER || !allReviewers.includes(REVIEWER)) throw new Error("Missing or unknown reviewer");
  if (!PR_NUMBER || !REVIEWED_HEAD) throw new Error("Missing PR number or reviewed commit");
  await updateReviewStatus(PR_NUMBER, REVIEWED_HEAD, { kind: "review", reviewer: REVIEWER, result: REVIEW_RESULT });
}
