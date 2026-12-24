# vstack operations

## Upgrading the caller

Replace the old workflow with [examples/agent.yml](../examples/agent.yml).
Use a vstack revision that includes both `vstack.yml` and `review.lock.yml`.
For a pre-merge test, point the caller at the PR's commit SHA.

- Store your gateway key as `OPENAI_API_KEY` in the calling repository. The
  previous `PROXY_API_KEY` mapping is no longer accepted.
- Replace `VSTACK_RESPONSES_URL` with `OPENAI_BASE_URL`. Remove the final
  `/responses` from the URL. The gateway must serve the Responses API and
  accept connections from GitHub-hosted runners.
- Remove the old `with` block and telemetry secret mapping. To keep a custom
  command or model, set `VSTACK_NAME` or `VSTACK_MODEL` in Actions variables.
- Keep both comment triggers for commands and inline replies. Add
  `pull_request_target` for automatic reviews on open, reopen and push.
  GitHub sends one update for a push that includes several commits.
- Even if you track `main`, update the caller on your default branch with
  `statuses: write`, `schedule` and `workflow_dispatch`. Only the findings
  job gets permission to write commit statuses.
- Remove the old owner check to accept requests from all contributors.
  To restrict usage, add a condition to the caller's review job.

## What runs

The [entry workflow](../.github/workflows/vstack.yml) selects all reviewers
for a PR update or review command. A newer update cancels the previous
automatic run on that PR. Comments run independently. Only the reviewer
identified by the original inline comment's bot account and label answers
a reply. Each invocation starts a fresh session.

For fork reviews, `pull_request_target` runs with the base repository's
credentials. gh-aw reads configuration from the base repository. vstack
loads its scripts from the reusable workflow revision. Never check out or
execute the contributor’s branch in this privileged workflow.
Codex reads the PR through GitHub tools with shell and editing disabled. The publisher can submit comment-only reviews on
the reviewed commit and reply in the original thread.

The caller grants the permissions requested by the generated jobs. The agent
can read contents, issues and PRs. Setup and reporting request Actions read
access and OIDC tokens. Reporting requests issue and PR write access, and the
publisher requests PR write access. No job requests contents write access.
Review the reference before giving it secrets or OIDC access.

## Keeping the findings status current

The findings job reads GitHub review threads and sets `vstack / findings`
on the PR head commit. A thread counts when its first comment comes from
`github-actions[bot]` and starts with a known reviewer label such as
`**vstack/bug-catcher**`. A reply cannot change who owns a thread.
The job can succeed while the status is red. To block merging, require
`vstack / findings` in your branch rules.

GitHub sends a [webhook](https://docs.github.com/en/webhooks/webhook-events-and-payloads#pull_request_review_thread)
for resolution and reopening. It has no corresponding
[Actions trigger](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows).
The example schedules a refresh every five minutes, even when no PRs are
open. GitHub can delay scheduled runs. These runs use Actions minutes
but no model tokens. Adjust the schedule for your budget or use
**Actions → vstack → Run workflow** to refresh all open PRs on demand.

## Troubleshooting

Check **Actions → vstack**. An ignored command, a skipped agent, a failed
detection step or a missing publication is not a clean review. Check the
agent, detection and safe outputs jobs for each reviewer. Issues, closed
PRs, edited comments, reruns and unrelated threads skip review. A missing
base URL stops the request before inference.

Both review and threat detection can consume model tokens through the gateway.
The prompt, repository contents, PR discussion and responses can reach that
service. Keep credentials out of comments and repository files.

## Optional telemetry

To export gh-aw telemetry, set the caller's `GH_AW_DEFAULT_OTLP_ENDPOINT`
variable to the collector's base URL. For authenticated export, store the
collector headers in the `GH_AW_DEFAULT_OTLP_HEADERS` secret as comma-separated
`key=value` pairs. Use a separate collector credential. This replaces the old
Codex-specific log and trace configuration. The events and attributes differ.
See [gh-aw OpenTelemetry](https://github.github.com/gh-aw/reference/open-telemetry/).
