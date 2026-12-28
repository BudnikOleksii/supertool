# Tasks

Story: #248

No behaviour change of the apps: only the afk scripts, the skills and the docs.

- [x] `pnpm afk:bugs list | file` (`bugs.mjs`; behaviours 3–5). Proof: `bugs.test.mjs`.
- [x] The hunter in the runner, the queue and the config; the fixer and the interval are gone (behaviours 1 and 7). Proof: `afk-loop.test.mjs`, `queue.test.mjs`, `repository.test.mjs`.
- [x] The skill `afk-bug-hunter` (behaviours 2 and 6). Proof: `pnpm ai:check`; the first hunt runs after #377.
- [x] `.claude/commands/fix-issue.md` is deleted.
- [x] T-161, the spec, the card and the board.
