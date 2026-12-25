# Tasks

Story: #263

No behaviour change

Only the merge policy of afk changes: two entries leave `riskyPaths`. No living spec covers it; `docs/sdd/spec.md` is its contract.

- [x] 1. `repository.test.mjs` runs the gates with the config of this repository: a pull request with a DTO and generated files passes without `approved` (B1), and one with a migration as well waits for it (B2). Both failed before the change.
- [x] 2. `afk.config.json` and `scripts/afk/testing/afk.config.json` lose the two entries. The other cases of the table of risky paths are unchanged.
- [x] 3. The map starts `client-drift` for a change of only generated files (B3), `changed-areas.test.mjs`.
- [x] 4. `docs/sdd/spec.md` §5 and §10, T-140 and a pointer in T-22.
- [x] 5. `pnpm afk:specs check` and `pnpm gates`.
