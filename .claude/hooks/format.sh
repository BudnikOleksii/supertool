#!/bin/bash
# PostToolUse hook (Edit|Write): formats the file the agent just wrote.
# Never blocks: a formatter failure is reported on stderr and the hook exits 0.
# Every run appends "<UTC time> <exit> <file>" to .claude/hooks/format.log (git-ignored).

set -u

project_dir="${CLAUDE_PROJECT_DIR:-$(pwd)}"
log_file="$project_dir/.claude/hooks/format.log"
payload="$(cat)"

if ! command -v jq >/dev/null 2>&1; then
  echo "format hook: jq is not installed, file not formatted" >&2
  exit 0
fi

file_path="$(printf '%s' "$payload" | jq -r '.tool_input.file_path // empty' 2>/dev/null)"

if [ -z "$file_path" ] || [ ! -f "$file_path" ]; then
  exit 0
fi

case "$file_path" in
  "$project_dir"/*) ;;
  *) exit 0 ;;
esac

case "$file_path" in
  */node_modules/* | */docs/history/* | */docs/changes/archive/*)
    exit 0
    ;;
  *.ts | *.tsx | *.cts | *.mts | *.js | *.jsx | *.cjs | *.mjs | *.json | *.md)
    formatter=(pnpm exec oxfmt --write "$file_path")
    ;;
  *.scss | *.css)
    formatter=(pnpm exec stylelint --fix "$file_path")
    ;;
  *)
    exit 0
    ;;
esac

output="$(cd "$project_dir" && "${formatter[@]}" 2>&1)"
status=$?

printf '%s %s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$status" "$file_path" >>"$log_file" 2>/dev/null

if [ "$status" -ne 0 ]; then
  printf 'format hook: %s exited %s for %s\n%s\n' "${formatter[2]}" "$status" "$file_path" "$output" >&2
fi

exit 0
