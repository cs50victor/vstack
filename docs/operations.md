# vstack operations

## Gateway settings

The [caller](../examples/agent.yml) uses the gateway credentials in the target repository. Your local Codex sign-in stays on your computer. Set the optional `VSTACK_MODEL` variable to select a model your gateway serves.

Use a URL-safe `OTEL_CLIENT_TOKEN`. Keep the LangWatch ingestion key on the gateway. Codex appends `/v1/logs` and `/v1/traces` to `VSTACK_TELEMETRY_URL`.

## Upgrading the caller

Replace the previous caller with [examples/agent.yml](../examples/agent.yml).
Remove the `workflow_run` trigger, the `publish-changes` input and the
`VSTACK_TOKEN` secret mapping. GitHub rejects callers that pass undeclared
inputs or secrets. The built-in GitHub token is enough to post the review.

The updated caller reads the repository variable `VSTACK_NAME`. Set it to
`vic` to keep using `/vic review`. An unset or empty value selects `/vstack review`.

## Skipped and failed reviews

Use your configured review command in a new top-level comment on your own open PR. The workflow
skips edited comments, reruns, issues, forks, other authors and PRs whose head
is the default or base branch. If the PR head changes during review, request
a fresh review on the new revision.

Diffs over 100,000 characters fail before Codex starts. Split the PR into
smaller changes. The review artifact contains only `reply.md` and expires
after one day.

## Traces and privacy

Search for `github.repository`, `github.run_id`, `github.issue_number`, or `git.commit` in the `github` environment. In LangWatch, check **Terminal** for commands missing from **Conversation**. Tool results are capped at 65,536 bytes. If export fails, check the Actions artifact for the reply.

Prompts, diffs, tool results, and replies can reach the configured services. Anyone with Actions read access may see logs and artifacts. Keep secrets out of prompts and CI output.

## Workflow safety

Keep the owner and repository checks on `issue_comment`. The reviewer has
read-only access to the code and PR. A separate job downloads the review
from the same run, checks the current head and posts a comment using
`pull-requests: write`. Neither job needs code write access.

## Development

Run `python3 -m unittest discover -s tests -v` with Python 3.11+ and Git. CI checks workflow syntax and tests the Codex Action against a local Responses and telemetry fixture with dummy credentials on owner pushes to main.
