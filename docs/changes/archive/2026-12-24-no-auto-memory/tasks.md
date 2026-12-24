# Tasks

Story: #266

No behaviour change

Only the way afk starts a tick and the tool of the visual QA change. No living spec covers them; `docs/sdd/spec.md` and `docs/ai/knowledge/visual-qa.md` do.

## 1. Runner (B1, B3)

- [x] 1.1 `buildClaudeEnv` sets `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, and `--dry-run` prints it. The tests failed on the unchanged runner.
- [x] 1.2 Nothing changes in `.claude/settings.json` for the memory, so an interactive session keeps it.

## 2. `playwright-cli` from the repository (B2)

- [x] 2.1 The root script `playwright-cli` starts the CLI of the `playwright` that `apps/e2e` pins; `apps/e2e/.playwright/cli.config.json` chooses its Chromium.
- [x] 2.2 `docs/ai/knowledge/visual-qa.md` has the commands, also those that start and stop the app in a worktree without `.env`; `.claude/agents/afk-reviewer.md` names the script, and the permission covers it.
- [x] 2.3 `scripts/ops/playwright-cli.test.mjs` starts the command and pins its commands and the default path of its config. It fails without the script.

## 3. The notes of the memory

- [x] 3.1 Each note was read once. What a role needs and the repository did not say moved: the CLI (2) and the undeclared dependency that a worktree hides (`phase-rules.md`).

## 4. Proof, docs and gates

- [x] 4.1 Isolated runs without the memory: the index is not in the context of a tick and of its subagent, and one captures a screen in both themes with `visual-qa.md` as its only document.
- [x] 4.2 `docs/sdd/spec.md` §11 and §12, and T-133 in `decisions.md`.
- [x] 4.3 `pnpm afk:specs check` and `pnpm gates`.
