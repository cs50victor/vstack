# Nightshift operations

## Gateway settings

The [caller](../examples/agent.yml) uses the gateway credentials in the target repository. Your local Codex sign-in stays on your computer. Set the optional `NIGHTSHIFT_MODEL` variable to select a model your gateway serves.

Use a URL-safe `OTEL_CLIENT_TOKEN`. Keep the LangWatch ingestion key on the gateway. Codex appends `/v1/logs` and `/v1/traces` to `NIGHTSHIFT_TELEMETRY_URL`.

## Enable writes

1. Give `NIGHTSHIFT_TOKEN` write access to **Contents**, **Issues**, and **Pull requests** in the target repository.
2. Set `publish-changes: true` in `.github/workflows/agent.yml`.

Fixes commit to the current PR branch. Issue implementations open a draft PR on a new branch. Humans merge.

The token determines who comments. To post as a specific user, authorize that account with a narrowly scoped token. A GitHub App posts as its bot. Generate a fresh installation token for each run because it expires. Either credential can trigger CI on pushes.

## Skipped runs and rejected patches

Automatic repair requires a failed first attempt of a `pull_request` workflow linked to one open PR. The repository owner must trigger the run and author the current head commit. Nightshift skips forks, default-branch heads, stale revisions, reruns, and its own repair commits. A new owner commit can trigger another attempt.

PR diffs can contain up to 100,000 characters. Repairs include the last 30,000 characters of failed job logs.

A separate publisher checks the live head and validates the patch against a clean checkout. It commits with GitHub’s `expectedHeadOid` and runs no proposed code. Download `changes.patch` from the run artifact within one day to inspect a rejected patch.

- Maximum 30 regular text files, 256,000 patch bytes, and 512,000 bytes across added or updated files.
- Hidden paths, executables, symlinks, and `AGENTS.md` are blocked.

## Traces and privacy

Search for `github.repository`, `github.run_id`, `github.issue_number`, or `git.commit` in the `github` environment. In LangWatch, check **Terminal** for commands missing from **Conversation**. Tool results are capped at 65,536 bytes. If export fails, check the Actions artifact for the reply.

Prompts, diffs, failed logs, tool results, and replies can reach the configured services. Anyone with Actions read access may see logs and artifacts. Keep secrets out of prompts and CI output.

## Workflow safety

Keep the owner and repository checks on `issue_comment` and `workflow_run`. Outsiders can trigger these events, and the workflow can access secrets. Never run fork code or download artifacts from the triggering CI run in a job with credentials.

The agent has a read-only GitHub token. The publisher reads artifacts only from its own Nightshift run. Proposed edits can affect code run by later CI jobs, so keep branch protections and review enabled.

## Development

Run `python3 -m unittest discover -s tests -v` with Python 3.11+ and Git. CI checks workflow syntax and tests the Codex Action against a local Responses and telemetry fixture with dummy credentials on owner pushes to main.
