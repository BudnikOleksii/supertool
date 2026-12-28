# Tasks

Story: #262

No behaviour change

- [x] The trial ends by its rule (acceptance criterion 3): the local review is back for every story, with the code and the tests from before #307 (T-154). Proof: `runs the review of a UI: no story without the lock` and `parseUiFlag` in `scripts/afk/afk-loop.test.mjs`.
- [x] Gate `main-tested` (T-153). Proof: `scripts/afk/gates.test.mjs`, "evaluateGates when main moved after CI" and "evaluateGates while CI runs on a moved main"; the restart and its limit in `scripts/afk/afk-loop.test.mjs`, "main moved after CI"; one live try on #360.
- [x] A pull request that waits on the human is read every 3 minutes. Proof: `stops at a passed gate` in `scripts/afk/afk-loop.test.mjs`.
- [x] The five nits of #322, the visual QA evidence in the body of a UI pull request, the stale texts about slice migrations.
- [x] `pnpm gates`.
