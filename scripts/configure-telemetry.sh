#!/usr/bin/env bash
set -euo pipefail

for url in "$RESPONSES" "$OTEL"; do
  [[ "$url" =~ ^https://[a-zA-Z0-9.-]+(:[0-9]+)?(/[a-zA-Z0-9._/-]*)?$ ]] \
    || {
      echo "Set the Responses and telemetry HTTPS URLs"
      exit 1
    }
done
[[ "$HAS_TOKEN" == true ]] || {
  echo "Missing OTEL_CLIENT_TOKEN"
  exit 1
}
mkdir -m 700 "$RUNNER_TEMP/codex-home" "$RUNNER_TEMP/result"
cat >"$RUNNER_TEMP/codex-home/config.toml" <<TOML
[shell_environment_policy]
inherit = "core"
exclude = ["*TOKEN*", "*KEY*", "*SECRET*", "OTEL_*"]

[otel]
environment = "github"
metrics_exporter = "none"
log_user_prompt = true
log_agent_responses = true

[otel.tool_result]
max_bytes = 65536

[otel.exporter.otlp-http]
endpoint = "${OTEL%/}/v1/logs"
protocol = "binary"

[otel.trace_exporter.otlp-http]
endpoint = "${OTEL%/}/v1/traces"
protocol = "binary"

[otel.span_attributes]
"nightshift.agent" = "$AGENT"
"github.repository" = "$GITHUB_REPOSITORY"
"github.run_id" = "$GITHUB_RUN_ID"
"github.issue_number" = "$NUMBER"
"git.commit" = "$SHA"
TOML
