# Set up a repository

Target the named repository or the current checkout if unambiguous.
Confirm the GitHub remote and default branch. Preserve existing work and
stricter policies.

Verify that `CONTRIBUTING.md` and `contributing/` are both in the repository
root and that every guide link resolves locally.

## 1. Detect the stack

Inspect source, manifests, lockfiles, workspaces, tool versions, scripts,
hooks and CI. Identify each maintained language and framework. Exclude
generated and vendored code. Reuse the project's package managers and tools.
Compare actively maintained tools against current upstream recommendations.
Fill gaps without duplicating checks.

### Plan the setup PRs

Before editing, group the remaining work into focused PRs, one branch per
change. Separate independent checks such as unused code and duplication.
Keep each tool with its config, lockfile changes, baseline, tests and docs.

Count the planned PRs after skipping work the repository already covers.
Title them `<type>: setup (1/n) <summary>`, `<type>: setup (2/n) <summary>`,
and so on in merge order. Replace `n` with that count in every title.

Base dependent PRs on their prerequisite so each diff shows only its own
changes. After a squash merge, merge the updated default branch into the next
PR's branch. Do not rebase it. Resolve any conflicts with the squashed commit
and verify the diff again.

## 2. Configure development tools

- Install and pin compatible dev dependencies. Commit configs and lockfiles.
- Configure formatting, strict type checking, linting, dead code, unused
  dependencies, duplication and complexity checks where applicable.
- Configure test runners, coverage reports and integration tests at
  external boundaries. Avoid arbitrary coverage thresholds.
- For existing debt, baseline current violations and fail on regressions.
  Preserve full checks on clean code. Keep unrelated cleanup out of setup.
- Install a fast pre-commit hook for staged files. Provide one command for
  all checks. Document setup, hooks and that command in the README.

## 3. Verify CI

Run the same check command in a clean checkout and on every PR. Include
tests and applicable builds. Keep PR code in unprivileged CI, separate
from vstack's credentialed review workflow.

Verify a deliberate violation fails locally, remove it and rerun.
In each PR, list the merge order, a reproducible check for that step,
its result and any gaps. Confirm applicable CI passes on each PR.
Promote recurring review findings to automated checks when reliable.

## 4. Configure GitHub

Replace `OWNER/REPO` with the verified repository. Enable squash-only
merges, GitHub's default squash message and automatic head branch deletion.

```sh
gh api --method PATCH repos/OWNER/REPO --silent \
  -F allow_squash_merge=true -F allow_merge_commit=false -F allow_rebase_merge=false \
  -f squash_merge_commit_title=COMMIT_OR_PR_TITLE -f squash_merge_commit_message=COMMIT_MESSAGES \
  -F delete_branch_on_merge=true
```

Verify the saved settings and report any mismatch.

```sh
gh api repos/OWNER/REPO --jq '{
  allow_squash_merge, allow_merge_commit, allow_rebase_merge,
  squash_merge_commit_title, squash_merge_commit_message, delete_branch_on_merge
}'
```

Use [Pullfrog](#pullfrog) by default for new repositories. Skip the gh-aw
caller unless the owner explicitly requests it. Report missing app access
instead of silently installing gh-aw. For existing reviewers, follow the
[migration steps](docs/pullfrog.md#checks-and-migration) before switching.

### Pullfrog

Run the [CLI setup](docs/pullfrog.md#agent-setup) for the user in the target
checkout. Verify identity, app access, existing settings and provider before
writing. Use `--repo OWNER/REPO` explicitly. Do not change shared billing or
credentials. Hand off only the blocked step, then resume and verify it.

For the default mode, copy [the template](.github/pullfrog.yml) to
`.github/workflows/pullfrog.yml` through a PR. Do not add `agent.yml`.

In **Settings → Secrets and variables → Actions**, these overrides are optional
for Pullfrog:

| Setting | Effect |
| --- | --- |
| Variable `PULLFROG_MODEL` | Use a provider-qualified model such as `openai/gpt-6.3-astra` with your own credentials. Unset it for normal console selection. |
| Secret `OPENAI_API_KEY` | Use this key instead of the one stored in Pullfrog. |
| Variable `OPENAI_BASE_URL` | With the GitHub key, use this gateway base URL without `/responses`. Otherwise use Pullfrog's provider settings. |

Apply the [single-agent settings](docs/pullfrog.md#single-agent) and read
them back with the CLI. Open a PR and push
a second commit. Verify the selected model, one review per revision and the
expected checks on the latest commit. Do not print credentials.

### Pullfrog specialists

When requested, use [the specialist caller](.github/pullfrog-specialists.yml)
instead of the single-review template. Install it as `.github/workflows/pullfrog-specialists.yml`.
Match `workflows: [CI]` to your CI workflow. Run the same CLI preflight, set
`review.mode` to `none` and do not install `agent.yml`. Follow the [specialist guide](docs/pullfrog.md#specialized-agents)
for per-role models. Verify three parallel jobs, one publisher and three
statuses on a fresh PR. The workflow dispatch input refreshes statuses only.

### Automatic reviews

Only for the opt-in gh-aw setup, copy [agent.yml](.github/agent.yml) to
`.github/workflows/agent.yml` instead of installing Pullfrog.

Use a CI workflow that runs on every `pull_request`. In the caller,
replace `CI` in `workflows: [CI]` with its exact workflow name.
[The requested event](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_run)
starts reviews alongside CI on the default branch. This keeps internal jobs
off the PR. Do not also trigger reviews on `pull_request_target`.

The review workflow has repository secrets even for forks. Never run PR code
or consume CI artifacts in it. Match the open PR, head repository, branch and
commit before publishing. Skip stale or ambiguous matches.

Check **Settings → Actions → Policies** for restrictions on
`.github/workflows/agent.yml`. If restricted, allow `workflow_run`,
`issue_comment`, `pull_request_review_comment` and `workflow_dispatch`
for this file only.
Keep the old event allowed until the new caller lands. Verify the saved
scope and events. Leave unrelated policies unchanged.

For an existing installation, copy the `workflow_dispatch` trigger and its
required `pr` input from the [caller](.github/agent.yml) to the default
branch. Verify a [refresh](README.md#commands-and-replies) on an open PR.
Only the target job should run. The person or app starting the refresh
needs Actions write access in the base repository.

### Branch protection

Protect the default branch against direct pushes. Require PRs and passing CI
using observed check names that run on every PR.

For single-agent Pullfrog, `pullfrog` reports run status and `pullfrog-approval` reports the
verdict. Enable and verify the desired checks on every supported PR type before
requiring them. Never require a manual-only check. When migrating, verify the new
checks before retiring old ones, with owner approval. Preserve independent CI
and required human reviews.

For Pullfrog specialists or `agent.yml`, open a fresh PR without commenting. Verify these
statuses on its latest commit and require the observed names.

- `vstack / review (code quality)`
- `vstack / review (evidence checker)`
- `vstack / review (pr scope)`

Verify effective rules and report pending checks, missing permissions
or plan restrictions. Leave unrelated settings unchanged.
