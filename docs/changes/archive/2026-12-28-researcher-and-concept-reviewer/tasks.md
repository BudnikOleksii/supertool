# Tasks

Story: #247

No behaviour change of the apps: only the afk scripts, the skills and the docs.

- [x] `pnpm afk:ideas list | file | review` (`ideas.mjs`; behaviours 2–6). Proof: `ideas.test.mjs`.
- [x] What it shares with `bugs.mjs` is in `reports.mjs`. Proof: `bugs.test.mjs`.
- [x] An approved concept is no undecided idea (behaviour 7). Proof: `ideas.test.mjs`, `inbox.test.mjs`.
- [x] The areas and the budgets in the config (behaviour 1). Proof: `repository.test.mjs`.
- [x] The skills `afk-researcher` and `afk-concept-reviewer`. Proof: `pnpm ai:check`; the first run comes after #377 and the first bug hunt. It has to show: three ideas from three areas, none close to another idea or story, each with evidence that the review confirms, and the cost under 6 and 4 USD per tick.
- [x] T-162, the spec, the card and the board.
