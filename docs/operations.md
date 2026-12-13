# Running Nightshift

## Configure the calling repository

Use an existing GitHub App or create a [private App](https://docs.github.com/apps/creating-github-apps/registering-a-github-app/registering-a-github-app) with webhooks disabled. Install it only on the repositories you trust. Give it **Contents**, **Issues** and **Pull requests** read/write and **Actions** read. The generated fixer uses the App for publication and run completion. The App’s Git credentials let its push trigger fresh checks. No webhook server or Codex GitHub App is needed.

In **Settings → Secrets and variables → Actions**, configure the following values.

| Name | Kind | Value |
| --- | --- | --- |
| `NIGHTSHIFT_APP_ID` | Variable | App client ID from the App settings |
| `NIGHTSHIFT_APP_BOT` | Variable | App login, for example `my-nightshift[bot]` |
| `NIGHTSHIFT_APP_PRIVATE_KEY` | Secret | Entire PEM private key generated for the App |
| `NIGHTSHIFT_GATEWAY_HOST` | Variable | DNS name only, such as `gateway.example.com` |
| `NIGHTSHIFT_MODEL` | Variable | Codex model supported by your gateway |
| `PROXY_API_KEY` | Secret | API key for the gateway’s OpenAI Responses endpoint |
| `OTEL_AUTHORIZATION` | Secret | Full telemetry authorization header value, including `Bearer ` before the client token |

GitHub-hosted runners need HTTPS access to the host. It serves `/v1/responses` and forwards `/otel/v1/traces` and `/otel/v1/logs` to your telemetry provider. Keep the provider’s ingestion key on the gateway.

## Who posts

GitHub shows the App’s bot login on each review comment. For example, both `bug-catcher` and `code-quality` can post as `my-nightshift[bot]`. The heading identifies the reviewer. Set `NIGHTSHIFT_APP_BOT` to the actual App login so its pushes trigger reviews. Changing this variable alone does not rename the bot.

The comment step uses a short-lived App token limited to Issues and Pull requests in the calling repository. The model receives no App private key. A private key can mint tokens for any installation of that App, so use a dedicated App when an existing one has access to unrelated repositories.

## What runs

The [example](../examples/agent.yml) targets personal repositories. Agents run on the owner’s same-repository PRs when opened or updated by the owner or the configured App. Only the owner’s first run for each push can start a repair. Forks and other contributors run the ordinary test job only. Only give trusted users write access to branches and workflow files in repositories with these secrets.

The [reviewer](../.github/workflows/review.md) reads its instructions from the PR base commit through GitHub’s read-only tools. A reviewer uses `noop` when clean or `add_comment` for findings. The findings job fails after GitHub returns a comment ID. Missing instructions or an unreadable diff should produce a missing-data error. The agent cannot publish code.

The [fixer](../.github/workflows/fix.md) reads failed job logs and review comments for the current commit. It can request one push to the triggering PR through gh-aw’s protected-file checks. If it cannot safely fix the problem it uses `noop`. A failure in the original run stays red. Look at the new commit’s checks to see whether the repair worked.

Keep the test jobs you want repaired in this workflow. If you add or rename a job, update both `fix.needs` and `fix.if`. Independent workflows are outside this trigger. For reviews alone, remove the fix job and keep the App credentials for comments.

## Inspect a run

Open **Actions → Nightshift** to inspect each reviewer, the fixer and their artifacts. The [shared config](../.github/workflows/shared/codex.md) exports gh-aw spans over OTLP/HTTP protobuf. Correlate them with `github.run_id`. Set the Actions variable `GH_AW_OTLP_LOGS_ENABLED` to `true` to include compact session logs. Metrics export is off. Traces do not guarantee a complete Codex transcript. Prompts, logs, artifacts and comments can expose repository content, especially in public repositories.

## Maintain the reusable workflows

Edit the Markdown sources in this repository. Regenerate both lock files with `gh extension install github/gh-aw --pin v1.4.8` and `gh aw compile`. Commit the generated files as written, including their action pins. Run `bun install --frozen-lockfile` and `bun test` to exercise the caller and compiled conditions. The example follows `main`. To test a branch, change both workflow references to the same branch name.

Use the Codex version that gh-aw selects when compiling. After upgrades, check the detection job for a security verdict. GitHub can mark the run green even when detection returns no verdict and the findings check skips.
