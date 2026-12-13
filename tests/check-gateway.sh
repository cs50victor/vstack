#!/usr/bin/env bash
set -euo pipefail

grep -qx "$AGENT" "$RUNNER_TEMP/result/reply.md"
test -s "$RUNNER_TEMP/logs"
test -s "$RUNNER_TEMP/traces"
grep -qx "$AGENT" "$RUNNER_TEMP/agent-tag"
