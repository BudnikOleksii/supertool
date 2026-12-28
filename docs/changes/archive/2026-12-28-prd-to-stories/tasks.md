# Tasks

Story: #363

No behaviour change

- [x] The queue of the product manager offers a concept in discovery (behaviour 1). Proof: "product-manager queue" in `scripts/afk/queue.test.mjs`.
- [x] Format of a PRD and `pnpm afk:prds check` in CI and in `pnpm gates` (behaviour 2). Proof: "listPrdProblems" and "prds.mjs check" in `scripts/afk/prds.test.mjs`.
- [x] A concept merges only as a PRD (behaviour 3). Proof: "a PRD merges only as a PRD" in `scripts/afk/afk-loop.test.mjs`.
- [x] One issue per story file, its labels, and no second issue after a stop (behaviours 4 to 6). Proof: "createPrdStories" in `scripts/afk/prds.test.mjs`.
- [x] The concept closes after its stories exist (behaviour 7). Proof: "the stories of a merged PRD" in `scripts/afk/afk-loop.test.mjs`.
- [x] `docs/sdd/spec.md` §1, §3, §5, §7, §9.5, §10 and §12, decision T-155.
- [x] `pnpm gates`.
