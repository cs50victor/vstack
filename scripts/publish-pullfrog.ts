import { github } from "./github.ts";
import { allReviewers, reviewerFromBody } from "./reviewers.ts";
import { reviewContext, runUrl } from "./reviewer-status.ts";
import { updateReviewStatus } from "./update-review-status.ts";

type Finding = { path: string; line: number; body: string };
type Comment = Finding & { commit_id: string; user: { login: string } };

function findings(raw: string | undefined): Finding[] | undefined {
  if (!raw) return;
  let result;
  try {
    result = JSON.parse(raw);
  } catch {
    return;
  }
  if (result?.complete !== true || !Array.isArray(result.findings) || result.findings.length > 5) return;
  for (const item of result.findings) {
    if (typeof item?.path !== "string" || !item.path || item.path.length > 512 ||
        !Number.isSafeInteger(item.line) || item.line < 1 ||
        typeof item.body !== "string" || !item.body.trim() || item.body.length > 1500) return;
  }
  return result.findings;
}

function key({ path, line, body }: Finding) {
  return JSON.stringify([path, line, body.trim().replace(/\s+/g, " ").toLowerCase()]);
}

export function collectReviews(results: Record<string, string | undefined>, previous: Comment[], head: string) {
  const seen = new Set<string>();
  for (const item of previous) {
    const reviewer = reviewerFromBody(item.body);
    if (item.user?.login !== "github-actions[bot]" || item.commit_id !== head || !reviewer) continue;
    seen.add(key({ ...item, body: item.body.slice(`**vstack/${reviewer}**`.length) }));
  }
  const comments: Finding[] = [];
  const incomplete = new Set<string>();
  for (const reviewer of allReviewers) {
    const items = findings(results[reviewer]);
    if (!items) {
      incomplete.add(reviewer);
      continue;
    }
    for (const item of items) {
      const text = item.body.trim().replace(/\s+/g, " ").replaceAll("@", "@\u200b")
        .replace(/[\\`*_{}[\]()<>!|~]/g, "\\$&");
      const id = key({ ...item, body: text });
      if (seen.has(id)) continue;
      seen.add(id);
      comments.push({ path: item.path, line: item.line, body: `**vstack/${reviewer}** ${text}` });
    }
  }
  return { comments, incomplete };
}

async function publish() {
  const { GITHUB_REPOSITORY, PR_NUMBER, REVIEWED_HEAD: head, REVIEWED_BASE: base, QUALITY, EVIDENCE, SCOPE } = process.env;
  if (!PR_NUMBER || !head || !base) throw new Error("Missing review target");
  const repo = `repos/${GITHUB_REPOSITORY}`;
  const pull = `${repo}/pulls/${PR_NUMBER}`;
  let review;
  try {
    const previous = await github(`${pull}/comments`, "--paginate", "--slurp");
    review = collectReviews({ "code-quality": QUALITY, "evidence-checker": EVIDENCE, "pr-scope": SCOPE }, previous.flat(), head);
    const { statuses } = await github(`${repo}/commits/${head}/status?per_page=100`);
    for (const role of allReviewers) {
      const status = statuses.find((s: { context: string }) => s.context === reviewContext(role));
      if (!status) throw new Error(`Missing pending status for ${role}`);
      if (status.target_url !== runUrl) return;
    }
    const pr = await github(pull);
    if (pr.state !== "open" || pr.head.sha !== head) return;
    if (pr.base.sha !== base) throw new Error("Review base changed");
    if (review.comments.length) {
      const response = await fetch(`${process.env.GITHUB_API_URL}/${pull}/reviews`, {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.GH_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ event: "COMMENT", commit_id: head, comments: review.comments }),
      });
      if (!response.ok) throw new Error(`Review publication failed: ${response.status}`);
    }
  } catch (error) {
    await updateChecks(new Set(allReviewers));
    throw error;
  }
  await updateChecks(review.incomplete);
  if (review.incomplete.size) throw new Error(`Incomplete reviews: ${[...review.incomplete].join(", ")}`);

  async function updateChecks(incomplete: Set<string>) {
    await Promise.all(allReviewers.map(reviewer => updateReviewStatus(PR_NUMBER!, head!, {
      kind: "review", reviewer, result: incomplete.has(reviewer) ? "failure" : "success",
    })));
  }
}

if (import.meta.main) await publish();
