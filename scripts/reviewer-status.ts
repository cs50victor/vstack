import { github } from "./github.ts";

export function reviewerLabel(reviewer: string) {
  return reviewer.replaceAll("-", " ");
}

export function reviewContext(reviewer: string) {
  return `vstack / review (${reviewerLabel(reviewer)})`;
}

export const runsUrl = `https://github.com/${process.env.GITHUB_REPOSITORY}/actions/runs/`;
export const runUrl = runsUrl + process.env.GITHUB_RUN_ID;

export async function postStatus(
  head: string,
  context: string,
  state: "pending" | "success" | "failure" | "error",
  description: string,
  targetUrl = runUrl,
) {
  await github(`repos/${process.env.GITHUB_REPOSITORY}/statuses/${head}`, "--silent",
    "-f", `state=${state}`, "-f", `context=${context}`,
    "-f", `description=${description}`, "-f", `target_url=${targetUrl}`);
}
