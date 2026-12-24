# Tasks

Story: #255

No behaviour change

Only tests change, and the config they read. No script and no value of `afk.config.json` changes.

- [x] 1. `scripts/afk/testing/afk.config.json` is the config of the tests; `createTestConfig` reads it. `config.test.mjs` shows that it matches the schema (B1).
- [x] 2. `scripts/afk/repository.test.mjs` holds every test about the values of this repository: `afk.config.json`, the Storybook glob, the root scripts of `ci.yml`, the names in `.env.example` (B2).
- [x] 3. What the tests of the scripts checked about the real config in passing is checked there directly: the table of risky paths, the models, the tick budgets and the limits of the runner (B3).
- [x] 4. With the prefix `DOCKET-` and a shorter list of risky paths only `repository.test.mjs` fails; the changed config is not committed.
- [x] 5. `docs/sdd/spec.md` §5 names the two files.
