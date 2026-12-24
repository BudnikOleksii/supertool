# Tasks

Story: #258

No behaviour change

Only the runner of afk changes: how it starts `claude`. No living spec covers it; `docs/sdd/spec.md` is its contract. The tests of section 1 were written first and failed on the unchanged runner.

## 1. Runner

- [x] 1.1 `buildClaudeArgList` passes `--effort medium` and `--setting-sources project` (B1, B4).
- [x] 1.2 It passes `--strict-mcp-config`, and `--mcp-config .mcp.json` when the worktree has that file (B3). A dry run without a worktree looks at the main checkout.
- [x] 1.3 `buildClaudeEnv` sets `ENABLE_CLAUDEAI_MCP_SERVERS=false` and removes `CLAUDE_CODE_EFFORT_LEVEL`; `runChildProcess` passes the environment on (B2, B4).
- [x] 1.4 `--dry-run` prints the command and the variable that is set, not the environment.

## 2. Proof by hand

- [x] 2.1 In an isolated run the bash guard refuses `git clean -f -n -d docs` (B5).
- [x] 2.2 A tick of `team-lead` and one of `code-reviewer` end with a directive, with `context7` as the only MCP server.

## 3. Docs and gates

- [x] 3.1 `docs/sdd/spec.md` §11 and §12, and T-128 in `decisions.md`.
- [x] 3.2 `pnpm afk:specs check` and `pnpm gates`.
