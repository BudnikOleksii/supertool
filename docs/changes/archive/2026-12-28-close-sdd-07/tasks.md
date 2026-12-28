# Tasks

Story: #381

No behaviour change

- [x] The commit subject and the title of a PRD (behaviour 1). Proof: `commitlint` accepts `docs(product): add PRD 001 …` and refuses `docs(product): PRD 001 …`.
- [x] The round of the phase `answers` (behaviour 2). Proof: read by the reviewer. The run that shows it is the next concept whose tick stops after the comment `kind=grill round=2` and before its status: after an answer the next tick has to go to `write`, not to a third question.
- [x] The oxlint version in `packages/lint-config/AGENTS.md` (behaviour 3).
- [x] The card, the board and DEBT-08 (behaviour 4).
- [x] `pnpm gates`.
