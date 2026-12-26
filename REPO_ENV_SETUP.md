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
changes. After a squash merge, rebase only the remaining changes onto the
updated default branch and verify the diff again.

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

### Automatic reviews

GitHub [blocks `pull_request_target` by default](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target#default-policy-for-pull_request_target)
in public repositories. Skip this policy change for private, internal
or manual-only setups. Fork reviews use repository secrets.
Verify the caller never runs PR code with those credentials.

1. Check **Settings → Actions → Policies** or run
   `gh api --paginate repos/OWNER/REPO/actions/policies`. Reuse a matching
   [event policy](https://docs.github.com/en/actions/how-tos/administer/control-workflow-execution).
   Report conflicting restrictions without weakening them.
2. If needed, create an **Active** policy scoped only to
   `.github/workflows/agent.yml`. Under **Restrict events**, allow all three
   caller events so automatic reviews, commands and replies keep working.
   - `pull_request_target` for opening, reopening and updating PRs
   - `issue_comment` for `/vstack review`
   - `pull_request_review_comment` for inline replies
3. Verify the scope, enforcement and events in the saved policy. For a
   repository policy, run `gh api repos/OWNER/REPO/actions/policies/POLICY_ID`
   with the saved policy ID.

### Branch protection

Protect the default branch against direct pushes. Require PRs and passing CI
using observed check names that run on every PR.

After the caller lands on the default branch, open a new PR without posting
`/vstack review`. Verify that `pull_request_target` starts all four reviewers
automatically. A comment-triggered run cannot verify this. Once
`vstack / findings` passes on the latest PR commit, require it on the default branch.

Verify effective rules and report pending checks, missing permissions
or plan restrictions. Leave unrelated settings unchanged.
