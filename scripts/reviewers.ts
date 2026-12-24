export const allReviewers = ["bug-catcher", "code-quality", "evidence-checker", "pr-reviewability"];

export function reviewerFromBody(body: string) {
  return allReviewers.find((reviewer) => body.startsWith(`**vstack/${reviewer}**`));
}
