# Tasks

Story: #417

No behaviour change

The app stays as it is: the change is a lint rule and the text about it.

## Proof of each behaviour

| Behaviour | Proof |
|---|---|
| B1 | the fixtures `good/adapter-key-value-store` and `bad/other-adapter-storage`, the unchanged bad fixtures, and `checkMayUseStorage` in `web-storage.test.mjs` |
| B2 | `web-storage.test.mjs`, "tells to use the port, or to create it together with its adapter" |
| B3 | `web-storage.test.mjs`, "names no package scope" |

- [x] 1. The tests and the two fixtures, seen failing on the old rule.
- [x] 2. The rule allows `packages/adapters/key-value-store` and says what to do.
- [x] 3. The good fixture has the shape of the future adapter: one function that gets the way to a storage and returns an instance; §5 describes it.
- [x] 4. The port table and the text of §5, and row 17 of §14 in `docs/architecture/target-architecture.md`.
