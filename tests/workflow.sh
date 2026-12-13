#!/usr/bin/env bash
set -euo pipefail

# Exercise the actual workflow steps against local Git and synthetic GitHub events.
export ROOT="$PWD"
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
cd "$scratch"
export GITHUB_WORKSPACE="$scratch"

export GITHUB_REPOSITORY=owner/repo GITHUB_RUN_ID=101 GITHUB_EVENT_NAME=pull_request
export GITHUB_OUTPUT="$scratch/output" GITHUB_EVENT_PATH="$scratch/event.json"
export AGENT=${1:-bug-catcher} SHA=0123456789abcdef0123456789abcdef01234567
export NUMBER=7 BRANCH=feature KIND=pr WRITE=false
export RESPONSES=https://gateway.example/v1/responses OTEL=https://gateway.example/otel HAS_TOKEN=true
export RUNNER_TEMP="$scratch"
export PR_HEAD=owner/repo MESSAGE="feat: new feature"

gh() {
  case "$1 $2" in
    "api repos/owner/repo") echo main ;;
    "api repos/owner/repo/pulls/7")
      jq -n --arg repo "$PR_HEAD" --arg sha "$SHA" '{
        state:"open",user:{id:1},head:{ref:"feature",sha:$sha,repo:{full_name:$repo}},base:{ref:"main"}}'
      ;;
    "api repos/owner/repo/contents/.github/agents/"*.md) cat "$ROOT/examples/agents/${2##*/}" ;;
    "api repos/owner/repo/commits/$SHA") jq -n --arg msg "$MESSAGE" '{author:{id:1},commit:{message:$msg}}' ;;
    "pr diff") echo "fixture diff" ;;
    "run view") echo "fixture failure" ;;
    "api graphql")
      cat >"$RUNNER_TEMP/mutation.json"
      echo "commit"
      ;;
    "api repos/owner/repo/issues/7/comments") cp "$RUNNER_TEMP/comment.md" "$RUNNER_TEMP/posted" ;;
    "api repos/owner/repo/issues/7") echo '{"state":"open","user":{"id":1},"title":"Issue title","body":"Details"}' ;;
    "api repos/owner/repo/commits/main") echo "$SHA" ;;
    "api repos/owner/repo/git/refs") echo "$*" >"$RUNNER_TEMP/branch" ;;
    "api repos/owner/repo/pulls") echo "$*" >"$RUNNER_TEMP/draft" ;;
    *)
      echo "Unexpected gh call: $*" >&2
      return 1
      ;;
  esac
}
export -f gh
step() { bash "$ROOT/scripts/$1.sh"; }
reject() {
  if step "$1"; then
    echo "Unexpected success in $1" >&2
    exit 1
  fi
}
expect_comment_failure() {
  reject publish >"$RUNNER_TEMP/publish.log"
  grep -Fq "::error::$AGENT posted a response on #$NUMBER." "$RUNNER_TEMP/publish.log"
}
skip() {
  : >"$GITHUB_OUTPUT"
  step resolve-target
  test ! -s "$GITHUB_OUTPUT"
}

jq -n --arg sha "$SHA" '{
  sender:{id:1},repository:{id:2,owner:{type:"User",id:1}},
  number:7,pull_request:{head:{sha:$sha}}}' >"$GITHUB_EVENT_PATH"
step resolve-target
grep -qx "sha=$SHA" output
step prepare-prompt
step configure-telemetry
grep -q "fixture diff" prompt.md
grep -Fq "\"nightshift.agent\" = \"$AGENT\"" codex-home/config.toml

if [[ -n "${1:-}" ]]; then
  grep -Fq "$(head -1 "$ROOT/examples/agents/$AGENT.md")" prompt.md
  cp prompt.md "$2/prompt.md"
  cp -R codex-home result "$2/"
  sed "s|https://gateway.example|http://127.0.0.1:18492|g" codex-home/config.toml >"$2/codex-home/config.toml"
  exit 0
fi

AGENT=code-quality step prepare-prompt
grep -q 'maintainability' prompt.md
grep -q 'NO_FINDINGS' prompt.md
echo '   ' >result/reply.md
CHANGED="" reject publish
test ! -e posted
echo NO_FINDINGS >result/reply.md
CHANGED="" step publish
test ! -e posted
printf 'NO_FINDINGS\nUnexpected additional text\n' >result/reply.md
CHANGED="" expect_comment_failure
grep -q 'Unexpected additional text' posted
rm posted
echo 'src/main.go:7 returns the wrong count' >result/reply.md
CHANGED="" expect_comment_failure
grep -q 'src/main.go:7 returns the wrong count' posted
test ! -e mutation.json
rm posted
AGENT=missing reject prepare-prompt
AGENT=../escape reject resolve-target
ORIGINAL=old ORIGINAL_BRANCH=feature reject check-revision
PR_HEAD=outsider/fork skip
jq '.sender.id = 3' event.json >outsider.json
GITHUB_EVENT_PATH="$scratch/outsider.json" skip
jq '.pull_request.head.sha = "old"' event.json >stale.json
GITHUB_EVENT_PATH="$scratch/stale.json" skip

export GITHUB_EVENT_NAME=workflow_run WRITE=true
jq '. + {action:"completed",workflow_run:{id:12,event:"pull_request",conclusion:"failure",
  head_sha:.pull_request.head.sha,head_repository:{id:2},actor:{id:1},run_attempt:1,
  pull_requests:[{number:7}]}}' event.json >ci.json
export GITHUB_EVENT_PATH="$scratch/ci.json"
step resolve-target
grep -qx "sha=$SHA" output
step prepare-prompt
grep -q 'fixture failure' prompt.md
MESSAGE='Nightshift-Run: 9' skip

git init -q source
cd source
echo old >old.txt
git add old.txt
git -c user.name=Test -c user.email=test@example.org -c commit.gpgsign=false commit -qm initial
make_patch() {
  SHA=$(git rev-parse HEAD) step collect-patch
  git reset -q HEAD
}
for file in .github/workflows/bad.yml nested/AGENTS.md binary link; do
  mkdir -p "$(dirname "$file")"
  case "$file" in
    binary) printf '\0' >"$file" ;;
    link) ln -s old.txt "$file" ;;
    *) echo blocked >"$file" ;;
  esac
  make_patch
  reject validate-patch
  rm "$file"
done
rm old.txt
echo new >new.txt
make_patch
step validate-patch
grep -qx 'changed=true' "$GITHUB_OUTPUT"
echo 'Fixed @someone' >"$RUNNER_TEMP/result/reply.md"
CHANGED=true HAS_WRITER=false reject publish
test ! -e "$RUNNER_TEMP/posted"
CHANGED=true HAS_WRITER=true expect_comment_failure
cd "$scratch"
jq -e --arg sha "$SHA" '.variables.input | .expectedHeadOid == $sha and
  .fileChanges.additions == [{path:"new.txt",contents:"bmV3Cg=="}] and
  .fileChanges.deletions == [{path:"old.txt"}]' mutation.json >/dev/null
grep -q 'commit' posted
if grep -q '@someone' posted; then exit 1; fi
rm posted

export GITHUB_EVENT_NAME=issue_comment KIND=issue BRANCH=main GITHUB_EVENT_PATH="$scratch/issue-event.json"
jq '. + {action:"created",issue:{number:7},comment:{user:{id:1},body:"/vic implement"}}' event.json >issue-event.json
step resolve-target
grep -qx 'kind=issue' output
step prepare-prompt
grep -q 'Issue title' prompt.md
CHANGED=true HAS_WRITER=true expect_comment_failure
grep -q 'Fixed' posted
grep -q 'refs/heads/nightshift/bug-catcher-7-101' branch
grep -q 'draft=true' draft
echo 'Workflow integration tests passed'
