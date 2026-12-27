import { $ } from "bun";

export function reviewerLabel(reviewer: string) {
  return reviewer.replace(/^pr-/, "PR-").replaceAll("-", " ");
}

export function reviewContext(reviewer: string) {
  return `vstack / review (${reviewerLabel(reviewer)})`;
}

export const runUrl = `https://github.com/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`;

export async function postStatus(
  head: string,
  context: string,
  state: "pending" | "success" | "failure" | "error",
  description: string,
  url = runUrl,
) {
  await $`gh api repos/${process.env.GITHUB_REPOSITORY}/statuses/${head} --silent \
    -f state=${state} -f context=${context} -f description=${description} -f target_url=${url}`;
}
