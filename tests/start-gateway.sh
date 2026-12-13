#!/usr/bin/env bash
set -euo pipefail

bash tests/workflow.sh "$AGENT" "$RUNNER_TEMP"
node tests/gateway.mjs >"$RUNNER_TEMP/gateway.log" 2>&1 &
for _ in {1..30}; do
  if test -s "$RUNNER_TEMP/ready"; then exit 0; fi
  sleep 1
done
cat "$RUNNER_TEMP/gateway.log"
exit 1
