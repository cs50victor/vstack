#!/usr/bin/env bash
set -euo pipefail

cd "$GITHUB_WORKSPACE/source"
patch="$RUNNER_TEMP/result/changes.patch"
test -f "$patch"
[[ -s "$patch" ]] || exit 0
(($(wc -c <"$patch") <= 256000))
git apply --cached --whitespace=error "$patch"
git diff --cached --raw -z --no-renames >"$RUNNER_TEMP/files"
invalid() {
  echo "Rejected unsafe or oversized patch" >&2
  exit 1
}
shopt -s nocasematch
size=0
count=0
while IFS= read -r -d '' entry && IFS= read -r -d '' path; do
  ((++count <= 30)) || invalid
  [[ "$entry" =~ ^:(100644|000000)\ (100644|000000)\  ]] || invalid
  [[ "$path" =~ ^[A-Za-z0-9_][A-Za-z0-9_./+\ @\(\)-]*$ ]] || invalid
  [[ "/$path" != */.* && "/$path" != */agents.md ]] || invalid
  if [[ "$entry" == *" D" ]]; then
    jq -n --arg path "$path" '{delete: {path: $path}}' || invalid
  else
    git show ":$path" >"$RUNNER_TEMP/blob" || invalid
    (((size += $(wc -c <"$RUNNER_TEMP/blob")) <= 512000)) || invalid
    iconv -f UTF-8 -t UTF-8 "$RUNNER_TEMP/blob" >/dev/null || invalid
    cmp -s "$RUNNER_TEMP/blob" <(tr -d '\000' <"$RUNNER_TEMP/blob") || invalid
    jq -n --arg path "$path" --rawfile text "$RUNNER_TEMP/blob" \
      '{add: {path: $path, contents: ($text | @base64)}}'
  fi
done <"$RUNNER_TEMP/files" >"$RUNNER_TEMP/edits"
((count > 0))
echo "changed=true" >>"$GITHUB_OUTPUT"
