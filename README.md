<h1 align="center">vstack</h1>

## How to use vstack

**Pullfrog is the default for new repositories.** Start with one review or
run three specialized agents in parallel. Install one caller, not all three.

| Choose | When you want | Workflow to copy into `.github/workflows/` |
| --- | --- | --- |
| [Pullfrog](#pullfrog) (default) | Automatic re-reviews, a configurable model and an optional approval check | [pullfrog.yml](.github/pullfrog.yml) |
| [Pullfrog specialists](#pullfrog-specialists) | Three parallel agents, per-role models, one publisher and three statuses | [pullfrog-specialists.yml](.github/pullfrog-specialists.yml) |
| [gh-aw](#three-vstack-reviewers) (opt-in) | Separate code quality, evidence and scope reviews with an independent status for each | [agent.yml](.github/agent.yml) |

1. Copy [CONTRIBUTING.md](CONTRIBUTING.md) and the entire [contributing/](contributing/)
   directory into your repository root. Merge local rules into the root guide.
   GitHub prioritizes `.github/CONTRIBUTING.md`. If present, point it to
   `[Contributing](../CONTRIBUTING.md)`.

2. Copy [.agents/](.agents/) into the same root. Keep existing skills.
3. Copy [.github/pull_request_template.md](.github/pull_request_template.md)
   to the same path. Copy [.github/pullfrog.yml](.github/pullfrog.yml) to
   `.github/workflows/pullfrog.yml`. For existing installations, follow the
   [migration steps](docs/pullfrog.md#checks-and-migration) first.
4. Ask your coding agent to follow [REPO_ENV_SETUP.md](REPO_ENV_SETUP.md)
   in your repository. Split the copied files, dev tools, hooks and CI into
   focused PRs. Start with `<type>: setup (1/n) <summary>`, replacing `n`
   with the number of PRs this repository needs.

### Pullfrog

Install the GitHub App on the selected repository. After `pullfrog.yml` lands
on the default branch, choose **Verify manual installation** in Pullfrog.
Enable **Automations → Review PRs** and use the [review instructions](docs/pullfrog.md)
to cover code quality, evidence and scope in one pass.

Use your console key and model, or override them with the `OPENAI_API_KEY`
Actions secret and `PULLFROG_MODEL` variable (for example `openai/gpt-6.3-astra`).
With the GitHub key, `OPENAI_BASE_URL` optionally selects your gateway.
No `agent.yml` is needed. Comment `@pullfrog review this` for a manual review.
The `pullfrog` check reports execution; `pullfrog-approval` reports the verdict.

### Pullfrog specialists

For separate code quality, evidence and PR scope reviews, copy
[pullfrog-specialists.yml](.github/pullfrog-specialists.yml) to
`.github/workflows/pullfrog-specialists.yml` **instead**. Match the workflow
name to your CI and turn off Pullfrog's automatic **Review PRs**. The agents
use the same rubrics as gh-aw. A separate publisher combines the results into
one inline review and updates three independent statuses. See [model overrides,
refresh and installation](docs/pullfrog.md#specialized-agents).

### Three vstack reviewers

For this opt-in setup, copy [.github/agent.yml](.github/agent.yml) to
`.github/workflows/agent.yml` instead of installing Pullfrog.

1. In **Settings → Secrets and variables → Actions**, add the secret
   `OPENAI_API_KEY` and the variable `OPENAI_BASE_URL` with your gateway URL,
   such as `https://gateway.example/v1`. Leave off `/responses`.
2. [Match the CI workflow name and event policy](REPO_ENV_SETUP.md#automatic-reviews).
3. Merge the setup PRs in order. Open a new PR without commenting.
   Check that each reviewer appears once on the latest commit. Open the
   run in **Actions → vstack** to inspect individual jobs.
4. Require the reviewer statuses in branch protection once verified.
   Use `/vstack review` for a manual rerun.

The caller tracks vstack’s `main`. Pin the reference to a reviewed commit
for controlled updates.

Any contributor can request a review. Restrict access with `jobs.review.if`. Remove
`workflow_run` for manual reviews only. Fork reviews use base repository
credentials. Keep fork code out of this privileged workflow. Reviews can send
code, prompts and discussion to your gateway and incur charges.
vstack disables gh-aw’s daily and per-run credit limits.
Set spending limits at the gateway if needed.

## What gets reviewed

The sections below describe the gh-aw workflow. For Pullfrog, see
[review settings and checks](docs/pullfrog.md).

- [Code quality](.github/workflows/shared/code-quality.md) checks maintainability and the repository's coding standards.
- [Evidence checker](.github/workflows/shared/evidence-checker.md) checks whether tests and reported results support the PR’s claims.
- [pr scope](.github/workflows/shared/pr-scope.md) flags unrelated changes and names that obscure important behavior. There is no size cutoff.

Each reviewer posts up to five inline findings and stays silent when
there are no new findings. A new push cancels the previous automatic review.
Each reviewer queues work separately per PR and reply thread. Replies to
the same thread still queue together, but don't block a full review.

## What fails CI

Each reviewer posts one commit status, such as `vstack / review (code quality)`.
It stays pending through publication and the final workflow result. An incomplete
review reports an error. A completed review fails if that reviewer still has
open findings. Follow the status link for the full Actions run.

[Unresolved threads](scripts/update-review-status.ts) count even on outdated
lines if `github-actions[bot]` opened them with a [vstack label](scripts/reviewers.ts).
GitHub Actions has no [trigger](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)
for resolving or reopening threads.

## Commands and replies

1. Fix and verify the finding. Reply in the original thread, then resolve it.
2. After resolving or reopening threads, run this once for the whole batch
   with Actions write access in the base repository.

   ```sh
   gh workflow run agent.yml -R OWNER/REPO -f pr=NUMBER
   ```

3. Verify the affected checks. The script counts open findings on the latest
   commit and updates only changed results. It skips missing, pending and
   errored reviews. It posts no comments and runs no AI reviewers.

You can also choose **Actions → vstack → Run workflow** and enter the PR
number on the default branch. Existing installations need the updated
[caller](.github/agent.yml) and [event policy](REPO_ENV_SETUP.md#automatic-reviews).

Routing, verification and status updates use the hosted runners' Node.js
runtime (22.18+ or 24.2+). They don't install Bun or restore a runtime cache.

Human replies to an inline finding ask the original reviewer to answer
in that thread. Bot replies are ignored. Replies leave CI unchanged.
A push still starts the usual automatic review.

Post `/vstack review` or `@vicatnight review` to rerun all reviewers.
Set `VSTACK_NAME` to `atlas` to use `/atlas review`. Set `VSTACK_MODEL`
to override the default `gpt-6.3-astra`.

## Troubleshooting

If automatic reviews are missing, check that GitHub requested the named
PR workflow and [allowed the event](REPO_ENV_SETUP.md#automatic-reviews).
A merge conflict or skipped CI can prevent that request. Re-running CI does
not emit another `requested` event. Use `/vstack review` instead.

In **Actions → vstack**, check [event routing](scripts/target.ts) first.
Reruns, edited comments and closed PRs are skipped. GitHub-hosted runners must
be able to reach your gateway’s Responses API. A missing or invalid
`OPENAI_BASE_URL` stops review before inference. For missing comments, check
each reviewer's `agent` and `safe_outputs` jobs.

The [agent](.github/workflows/review.md) can write locally with Bash but has
read-only GitHub access and no checkout. It can read everything its workflow
token can access, including untrusted PRs, comments and files at any commit.
A separate job [validates](scripts/verify.ts) and publishes inline comments and
thread replies. It rejects approvals and change requests. The additional AI
threat scan is disabled.
Check [job permissions](.github/workflows/review.lock.yml) before granting OIDC access.

For [gh-aw telemetry](https://github.github.com/gh-aw/reference/open-telemetry/),
set the `GH_AW_DEFAULT_OTLP_ENDPOINT` variable to the collector base URL.
For authentication, store comma-separated `key=value` headers in the
`GH_AW_DEFAULT_OTLP_HEADERS` secret using a separate collector credential.

## Contributing

Start with the [shared guide](CONTRIBUTING.md) and [vstack coding standards](CODING_STANDARDS.md).
Define the observable outcome for callers. Resolve open decisions through
[grilling](.agents/skills/grilling/SKILL.md).

For caller changes, update the [Pullfrog template](.github/pullfrog.yml)
or [gh-aw caller](.github/agent.yml) and document
required permissions and secrets. Explain rollback limits in the
[PR description](.github/pull_request_template.md). Published comments survive a revert.

### Verify vstack

Use [the pinned Bun version](.bun-version) and
[gh-aw](https://github.com/github/gh-aw) v1.4.8.
Edit [review.md](.github/workflows/review.md) or its [rubrics](.github/workflows/shared).
Commit the regenerated lockfile.

```sh
bun test
gh aw compile review
gh aw lint .github/workflows/review.md .github/workflows/*.yml .github/agent.yml .github/pullfrog*.yml
```

Check default and custom commands. A fork PR push selects all reviewers,
an inline reply selects its reviewer and a closed PR selects none.
Link a run for GitHub-dependent behavior.

Compare old and new prompts on the same defect and a similar correct diff.
Report findings, false positives, misses and untested cases.
