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

### Optional CI on Depot

Keep Pullfrog in GitHub Actions. For [automatic gh-aw reviews](#automatic-reviews),
keep a GitHub Actions workflow running on every `pull_request` and name it
in `agent.yml` under `workflow_run.workflows` (default `CI`). A Depot CI
check alone cannot trigger that review.

1. [Connect Depot Code Access and install the CLI](https://depot.dev/docs/ci/quickstart).
   Run `depot login` and `depot ci migrate preflight` in the target checkout.
2. On a branch, copy only the unprivileged CI workflow to
   `.depot/workflows/ci.yml`. For Ubuntu 24.04, use
   `runs-on: depot-ubuntu-24.04`. Check [compatibility](https://depot.dev/docs/ci/compatibility)
   and keep review credentials out of CI.
3. Run `depot ci run --workflow .depot/workflows/ci.yml` from a checkout
   with only the intended changes. The CLI uploads local changes. Follow
   the printed status command and check the test results.
4. Open a PR and verify Depot runs automatically on its latest commit.
   Check the [name and source](https://depot.dev/docs/ci/observability/github-checks)
   in GitHub. A job named `check` in workflow `CI` can appear as `CI / check`.
   With owner approval, [require the observed Depot check](#branch-protection).
   Confirm it passes in `gh pr checks --required` before retiring duplicate
   jobs and their old requirements.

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

Follow [Pullfrog’s setup guide](https://pullfrog.com/docs/getting-started) using
[the vstack template](.github/pullfrog.yml). Apply the
[read-only settings and review prompt](docs/pullfrog.md#single-agent).
Enable both run status and approval verdict in the repository console.
Copying the workflow alone does not turn on the verdict.

Optional Actions overrides: `PULLFROG_MODEL` (e.g. `openai/gpt-6.3-astra`),
`OPENAI_API_KEY` (secret) and `OPENAI_BASE_URL` (only with that secret).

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

For single-agent Pullfrog, [verify the verdict](docs/pullfrog.md#checks-and-migration)
on every supported PR type before requiring `pullfrog-approval` alongside CI.
If any mergeable PR type lacks automatic coverage, report the gap and defer
the requirement. `pullfrog` reports execution, not the verdict.
Never require a manual-only check. When migrating, verify the new
checks before retiring old ones, with owner approval. Preserve independent CI
and required human reviews.

For `agent.yml`, open a fresh PR without commenting. Verify these
statuses on its latest commit and require the observed names.

- `vstack / review (code quality)`
- `vstack / review (evidence checker)`
- `vstack / review (pr scope)`

Verify effective rules and report pending checks, missing permissions
or plan restrictions. Leave unrelated settings unchanged.
