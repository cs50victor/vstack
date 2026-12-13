# Nightshift Actions

Run Codex on GitHub-hosted runners from a PR conversation, an issue, or failed CI. One reusable workflow handles personal repositories. Each repository gets a small [caller workflow](examples/nightshift.yml).

| Trigger | What happens |
| --- | --- |
| `@vicatnight review` | Comment with findings on the PR diff. |
| `@vicatnight explain` | Explain the PR and its risks. |
| `@vicatnight fix <request>` | Propose edits to the PR branch. |
| `@vicatnight implement` | Propose a change for an open issue. |
| Failed `CI` run on a PR | Read failed job logs and try one repair. |

Use `/vic` instead of `@vicatnight` to avoid notifying a GitHub user. Commands go at the start of a new top-level comment. Only the personal repository owner can request work on their own issues and same-repository PRs.

## Install

1. In the **target repository**, open **Settings → Secrets and variables → Actions**. Configure the values below. Keep credentials out of workflow files.
2. Copy [examples/nightshift.yml](examples/nightshift.yml) to `.github/workflows/nightshift.yml` on the default branch. Change `[CI]` to the exact workflow **name** of your PR checks. Remove the `workflow_run` block for manual commands only.
3. On your own same-repository PR, comment `/vic review`. Follow **Actions → Nightshift** for the run and look for the reply in the PR conversation.

| Actions setting | Kind | Example or purpose |
| --- | --- | --- |
| `NIGHTSHIFT_RESPONSES_URL` | Variable | `https://gateway.example/v1/responses` (full Responses API URL) |
| `NIGHTSHIFT_TELEMETRY_URL` | Variable | `https://gateway.example/otel` (base before `/v1/logs` and `/v1/traces`) |
| `NIGHTSHIFT_MODEL` | Optional variable | Model ID served by the gateway. Defaults to Codex's selection. |
| `PROXY_API_KEY` | Secret | Client key accepted by the Responses gateway. |
| `OTEL_CLIENT_TOKEN` | Secret | URL-safe bearer token for the telemetry gateway. Keep the LangWatch ingestion key on the gateway. |
| `NIGHTSHIFT_TOKEN` | Optional secret | Credential for a different commenter or for publishing changes. |

Use an existing HTTPS gateway reachable from GitHub. The workflow needs no dedicated worker server or Codex GitHub App. Model use and GitHub-hosted minutes follow your provider and GitHub plans. Your computer's Codex sign-in stays local.

## Publishing

By default Nightshift comments as `github-actions[bot]` and saves a one-day artifact containing the reply and, for edits, `changes.patch`. Inspect the patch before applying it. A mention is a trigger. To post as a specific account, authorize that account separately and give it access to the target repository.

To enable writes, set `publish-changes: true` in the caller and supply `NIGHTSHIFT_TOKEN` with **Contents**, **Issues** and **Pull requests** write access to the target repository. Use a narrowly scoped user token or pass a fresh GitHub App installation token from a trusted caller. App tokens expire, so do not store one as a permanent secret. Pushes using a separate credential can trigger normal CI. GitHub App comments use the app's bot identity.

* Fixes commit to the current PR branch. Implementations create a new branch and a draft PR. Humans merge.
* The agent job uses a read-only GitHub token. A fresh publisher validates the patch against a clean checkout, checks the live head and commits with GitHub's `expectedHeadOid`. It runs no proposed code.
* The publisher accepts up to 30 regular text files, a 256,000-byte patch and 512,000 bytes of resulting added or updated files. It rejects hidden paths, executable files, symlinks and `AGENTS.md`. A rejected patch remains available for inspection.
* Keep branch protections and review enabled. Model-generated changes can affect code later executed by CI. Only use trusted branches and restrict who can modify workflows or repository settings. The example pins v1.0.0 by commit SHA. Keep this pin when installing and review any upgrade before changing it.

**Trigger safety:** Security scanners flag `issue_comment` and `workflow_run` because they can access repository secrets even when an outsider supplies the event. Keep the owner and same-repository checks in place. The publisher reads only artifacts from its own Nightshift run. Never execute code from a fork or download build artifacts from the triggering CI run in a job with credentials.

## CI and telemetry

Automatic repair requires a first-attempt failed `pull_request` run with one associated PR, the current head SHA, and the owner's triggering account and head commit author. Forks, closed PRs, default-branch heads, reruns and previous Nightshift repair commits are skipped. A new owner commit can trigger another repair. Reviews and fixes accept diffs up to 100,000 characters. Repair includes the last 30,000 characters of failed job logs.

Codex sends native OpenTelemetry logs and traces with `environment = "github"`. Search by `github.repository`, `github.run_id`, `github.issue_number` or `git.commit`. LangWatch's **Terminal** view can show commands absent from **Conversation**. The reply also appears in the Actions artifact. Tool result logs are capped at 65,536 bytes. Allow for incomplete traces if export fails.

**Privacy:** Prompts, diffs, failed logs, tool results and replies can reach the configured services. Anyone with Actions read access may see run output and artifacts. Treat public repository runs as public. Do not include sensitive information in requests or CI output.

## Development

Run `python3 -m unittest discover -s tests -v` with Python 3.11+ and Git. CI checks workflow syntax and tests the pinned Codex Action against a loopback Responses and OTLP fixture on owner pushes to main. The fixture uses dummy credentials.
