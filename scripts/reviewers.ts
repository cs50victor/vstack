export const allReviewers = ["code-quality", "evidence-checker", "pr-scope"];

export function reviewerFromBody(body: string) {
  return allReviewers.find((reviewer) => body.startsWith(`**vstack/${reviewer}**`));
}
