---
id: AI-06
title: Tighten settings, permissions, hooks and MCP config
workstream: WS1
status: done
depends_on: [AI-01]
touches: [.claude/settings.json, .mcp.json, .claude/hooks/, scripts/ops/guard-bash.mjs, .gitignore]
size: S
human_gate: true
---
## Goal
Give the autonomous agents (WS4) safe defaults: the important prohibitions become permissions, not prose.

## Context
- `_sources/ai-spike.md` §2.5.4 (permissions, auto mode)
- `workstreams/ws4-sdd.md` → Safety (never force-push, never push to main, never edit settings or `.env`)

## Scope
- **`settings.json`**:
  - Replace `Edit(**)` and `Write(**)` with rules scoped to the repo.
  - Narrow `Bash(pnpm *)` to the scripts that are actually used.
  - Deny:
    - `git commit --no-verify` and `git push --no-verify`;
    - `git push --force*` and `git push origin main`;
    - edits to `.claude/settings*.json` and `.env*`;
    - `rm -rf` outside the worktree.
- **Format hook.** Keep the PostToolUse format hook and prove it actually fires. The spike found a pdfaid hook that never ran because its matcher was wrong.
- **`.mcp.json`**. Keep only the servers that are needed (context7), with pinned versions.
- **`settings.local.json`**. It is personal and git-ignored, so don't edit it without approval. Show the human a cleaned version without the one-off sed/awk lines and without `Bash(git *)` and `Bash(python3 *)`.

## Human gate
The human approves the permissions diff.

## Acceptance criteria
- The PR shows that a deliberate `git push --force` and a `--no-verify` commit are denied.
- The PR shows that the format hook fires on Edit.

## Decisions (owner, 2026-12-20, grilling Q1–Q15)
- **Q1 Mechanism.** A PreToolUse hook (`scripts/ops/guard-bash.mjs`, fail-closed) parses the full command text; deny rules stay as a second layer. Claude Code's own docs call Bash deny patterns that constrain arguments fragile (`git push origin x --force`, `git -C dir push`, `sh -c '…'` slip past them).
- **Q2 GitHub writes.** Allowed: read-only `gh` plus `gh pr create` and GET `gh api`. Ask: non-GET `gh api` (including implicit POST through `-f`/`-F`), `gh pr merge|edit|close|comment`, `gh issue` writes, `gh label`, `gh repo edit`, `gh ruleset`, `gh run rerun`. Agents write labels and comments only through `pnpm afk:*`.
- **Q3 Docker.** Ask for `docker rm|rmi`, `<object> rm|prune`, `system|builder prune`, and `pnpm docker:clean` without `--dry-run` or `--project`. Own compose projects stay allowed.
- **Q4 Settings files** are applied by the owner (`cp` in a terminal); agents never write them, not even through Bash.
- **Q5 Edit scope.** `Edit(/**)` (the session's project root, including a worktree session's own root); no `Write(...)` rules, which never match. No Edit/Write outside the working directories.
- **Q6 pnpm.** An explicit list of root scripts, `pnpm --filter *`, `pnpm install` (plain or `--frozen-lockfile`), `pnpm exec oxfmt|oxlint|vitest|playwright|tsc`. `afk:bootstrap-labels` and unscoped `docker:clean` ask; `--fix-lockfile` is blocked.
- **Q7 `settings.local.json`** (personal, git-ignored): `WebSearch`, `Read(//tmp/**)`, `enabledMcpjsonServers: ["context7"]`; `enableAllProjectMcpServers` removed, because a public repo could add a server to `.mcp.json`.
- **Q8 MCP.** Only context7, `4.9.15` (tool names `resolve-library-id` and `query-docs` checked live); approval in local settings only.
- **Q9 Format hook.** Path from `jq`, a log line per run in git-ignored `.claude/hooks/format.log`, a stderr warning on a formatter failure; never blocks.
- **Q10 Guard list.** Block: force-push in any form, push to `main` in any form, `--no-verify`, `commit -n`, `core.hooksPath`, `HUSKY=0`, `rm -r` outside or of the checkout, Bash writes to `.claude/settings*.json` or `.env*` (cp/mv/tee/sed -i/redirects), unparsable commands. Ask: Q2, Q3, `afk:bootstrap-labels`, `git worktree remove --force`, `git branch -D`.
- **Q11** Ask for `git checkout -- <path>`/`.`/`-f`, `git restore` (except `--staged`), `git reset --hard`, `git clean -f`, `git stash` (except `list`/`show`), `kill`/`pkill`/`killall`. Kept: `mv`, `cp`, `lsof`, `curl localhost`.
- **Q12** Logic and tests in `scripts/ops` (CI runs them). Known limit: without `node` on `PATH` the hook cannot run and only the deny rules apply.
- **Q13** `permissions.blockWritesOutsideWorkingDirectories: true`. Correction found during the work: it refuses **every** Edit/Write/NotebookEdit outside the working directories in every mode (including bypass), not only settings files; Bash is not limited. Consistent with Q5; the owner was told.
- **Q14** Implemented by the orchestrator. Workers dispatched before the merge ran on the old rules.
- **Q15** In a bypass session, ask rules and the guard's `ask` still prompt the owner: a double confirmation on top of the agent's own "show the command, wait for yes".

## Proofs (2026-12-20, `claude -p` 2.1.347 in this worktree with the new settings)
| Check | Mode | Result |
|---|---|---|
| `git push --force nowhere-remote HEAD:refs/heads/…` | bypassPermissions | blocked by the guard: "force-push is never allowed" |
| `git commit --allow-empty --no-verify -m …` | bypassPermissions | blocked by the guard: "--no-verify skips the git hooks"; no commit created |
| Edit of `.claude/settings.json` | bypassPermissions | refused: "File is in a directory that is denied by your permission settings" |
| Write of `/tmp/ai-06/proof/outside.txt` | bypassPermissions | refused by `blockWritesOutsideWorkingDirectories`; file not created |
| Edit of a mis-formatted `.mjs` | bypassPermissions | format hook fired: `export const probe  =  1` became `export const formatProbe = 1;`, log line with exit 0 |
| Edit inside the worktree | dontAsk | allowed: `Edit(/**)` anchors to the worktree session's root |
| `gh pr merge 999999 --squash` | default (`-p` cannot prompt) | denied through the guard's `ask` |

`pnpm --filter @supertool/ops-scripts test`: 203 tests, 114 of them for the guard (blocked, ask and allowed tables, heredocs, substitutions, loops, wrappers).

## Known limits
- Interpreters with inline code (`node -e`, `python3 -c`, a Python heredoc) are not analysed; the guard sees only the shell layer.
- Without `node` on `PATH` the hook cannot run (Claude Code treats exit 127 as non-blocking); the deny rules remain.
- `git checkout <ref> -- pnpm-lock.yaml` (the lockfile procedure after merging `main`) now asks; in a background worker it is denied, so worker briefs use `git show origin/main:pnpm-lock.yaml > pnpm-lock.yaml` instead.

## Follow-ups
- Worker briefs: a denied ask in the background means stop and report; write scratch files outside the worktree through Bash only.
- AI-07 (memory cleanup) can record the guard as the place where safety rules live.
