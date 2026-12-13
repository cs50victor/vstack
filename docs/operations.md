# Agent configuration

The [caller](../examples/agent.yml) owns the triggers and agent list. The [shared workflow](../.github/workflows/agent.yml) runs one agent per call. Each name selects `.github/agents/<name>.md` from the caller's default branch. Use 1–63 lowercase letters, digits, underscores or hyphens, starting with a letter or digit. Empty or missing files fail the run.

Keep the caller's permissions and secret mappings when adapting these examples. The workflow accepts owner-triggered events on personal repositories. It skips forks, closed targets, reruns, and PRs from the default branch. Only trusted users should have write access to your repository and workflows.

## Check results

The workflow tells every read-only agent to return exactly `NO_FINDINGS` for a clean review. That passes without a comment. Any other nonempty reply is posted and fails the check. Missing or blank replies fail without posting. The example uses `fail-fast: false` so every reviewer can finish.

Agents with writes enabled publish any validated changes first. Their comment also fails the check, even when a commit or draft PR succeeded. Check the new commit's CI results to verify a fix.

## Manual comments

To run a reviewer on request, replace the caller's `on` block with the following YAML.

```yaml
on:
  issue_comment:
    types: [created]
```

Replace the review job's `if`, matrix and concurrency settings with this condition and select a single agent in `with`.

```yaml
if: >-
  github.actor == github.repository_owner &&
  github.event.issue.pull_request &&
  startsWith(github.event.comment.body, '/vic review')
uses: cs50victor/nightshift-actions/.github/workflows/agent.yml@v1
with:
  agent: bug-catcher
```

Choose the command in YAML. For example, use `@vicatnight review` as the prefix instead. The comment text is included in the task. To implement an issue, use `!github.event.issue.pull_request` inside the condition, choose an implementation prompt and enable writes.

## Failed CI

For a separate repair workflow, replace the caller's trigger with the exact name of your PR checks.

```yaml
on:
  workflow_run:
    workflows: [CI]
    types: [completed]
```

Replace the job's `if`, matrix and concurrency settings with the following. Create `.github/agents/ci-fixer.md` with instructions to diagnose the failing checks, make a minimal fix and preserve test coverage.

```yaml
if: >-
  github.actor == github.repository_owner &&
  github.event.workflow_run.conclusion == 'failure' &&
  github.event.workflow_run.event == 'pull_request' &&
  github.event.workflow_run.head_repository.full_name == github.repository
uses: cs50victor/nightshift-actions/.github/workflows/agent.yml@v1
with:
  agent: ci-fixer
  publish-changes: true
```

Nightshift accepts a first-attempt failure with one associated open PR at the same head SHA. The owner must have authored that commit. Nightshift skips its own repair commits. It includes up to 100,000 bytes of PR diff and the last 30,000 bytes of failed job logs. Larger diffs stop the run.

## Enable writes

By default, agents run read-only and comment as `github-actions[bot]`. To enable edits, set `publish-changes: true` and add this entry to the caller job's `secrets` block.

```yaml
NIGHTSHIFT_TOKEN: ${{ secrets.NIGHTSHIFT_TOKEN }}
```

Use a repository-scoped token with write access to Contents, Issues and Pull requests. For a GitHub App, generate a fresh installation token in a trusted caller. A separate credential lets pushes trigger normal CI. The credential determines the commenter identity.

A separate job validates the patch on a clean checkout without running proposed code. It checks the live branch and commits against the expected SHA. A PR gets a commit on its branch. An issue gets a new branch and draft PR. Humans merge.

- Limit writes to one agent per revision. Competing edits against an outdated head fail.
- Patches may touch up to 30 regular UTF-8 text files, with 256,000 patch bytes and 512,000 resulting bytes across additions and updates. Hidden paths, executables, symlinks and `AGENTS.md` are blocked.
- Keep branch protections and owner checks. Never execute code from a fork or import another run's artifacts in a privileged job.

## Traces

Use `NIGHTSHIFT_MODEL` to choose a gateway model. Set a URL-safe `OTEL_CLIENT_TOKEN` and keep the LangWatch ingestion key on the gateway. Codex sends logs and traces to `/v1/logs` and `/v1/traces` under the configured telemetry URL.

Filter by `nightshift.agent`, `github.repository`, `github.run_id`, `github.issue_number`, or `git.commit`. In LangWatch, check **Terminal** for commands missing from **Conversation**. Tool results are capped at 65,536 bytes. Each agent's reply and optional patch remain in Actions artifacts for one day.

Prompts, diffs, tool results, failure logs and replies can reach configured services and appear in public runs. Keep sensitive data out of them.

## Tests

Run `bash tests/workflow.sh` with Bash, Git and jq. It exercises the [Bash scripts](../scripts) directly with synthetic GitHub events and real Git patches. CI also runs ShellCheck, checks workflow syntax and runs both example agents against local Responses and telemetry fixtures using dummy credentials.
