# Tasks

Story: #267

No behaviour change

Only the merge policy of afk changes: one entry in `riskyPaths`. No living spec covers it; `docs/sdd/spec.md` is its contract.

- [x] 1. The table of risky paths in the tests has `.mcp.json`. The case failed against both configs before the change (B1).
  A pull request with only this file waits for `approved` and passes after it; that test failed too.
- [x] 2. `afk.config.json` and `scripts/afk/testing/afk.config.json` list `.mcp.json` (B1). The other cases of the table are unchanged and green (B2).
- [x] 3. `docs/sdd/spec.md` §5 and §10, and T-129 in `decisions.md`.
- [x] 4. `pnpm afk:specs check` and `pnpm gates`.
