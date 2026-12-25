# Tasks

Story: #259

No behaviour change

Only the instructions of the afk subagents change. `docs/sdd/spec.md` is their contract.

- [x] 1. The rule stands once, in `docs/sdd/spec.md` §9.2 (B1, B2, B3). The spec writer and the spec reviewer point to it.
- [x] 2. The two reviewer subagents have `Agent` in `disallowedTools` (B4).
- [x] 3. A run of the spec reviewer on the change folder of #230 before its implementation, and a run that shows the missing tool. Both are in the pull request.
- [x] 4. `pnpm ai:check`, `pnpm afk:specs check` and `pnpm gates`.

No test file can exercise an instruction, so runs of the model are the proof here.
