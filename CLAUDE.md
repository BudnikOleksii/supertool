@AGENTS.md

## Claude Code only

- Open pull requests with the `create-pr` skill; work through review comments with `review-comments`.
- A PreToolUse hook (`scripts/ops/guard-bash.mjs`) asks before risky shell commands, and in a background agent an "ask" is a denial. Do not work around a denial: stop and report it.
- A PostToolUse hook (`.claude/hooks/format.sh`) formats every file you write or edit.
- Path-scoped conventions live in `.claude/rules/` and load when you touch a matching file. Each nested `CLAUDE.md` only imports the `AGENTS.md` next to it.
