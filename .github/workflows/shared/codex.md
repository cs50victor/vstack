---
engine:
  id: codex
  version: "0.175.0"
  model-provider: openai
  env:
    OPENAI_BASE_URL: https://${{ vars.NIGHTSHIFT_GATEWAY_HOST }}/v1
model: ${{ vars.NIGHTSHIFT_MODEL }}
env:
  OTEL_EXPORTER_OTLP_PROTOCOL: http/protobuf
  GH_AW_OTEL_METRICS: "false"
observability:
  otlp:
    endpoint: https://${{ vars.NIGHTSHIFT_GATEWAY_HOST }}/otel
    headers:
      Authorization: ${{ secrets.OTEL_AUTHORIZATION }}
safe-outputs:
  activation-comments: false
  report-failure-as-issue: false
  report-failed-jobs: false
  require-agent-success: true
  noop:
    report-as-issue: false
  report-missing-data:
    create-issue: false
  report-incomplete:
    create-issue: false
  report-missing-tool:
    create-issue: false
---
