# Tasks

Story: #223

No behaviour change

Files that change:

- `apps/api/test/integration/build-output.integration.spec.ts`
- `docs/ai/knowledge/testing.md`, `docs/modernization/tasks/DEBT-04-api-robustness-tests.md`, `docs/modernization/workstreams/ws4-sdd.md`, and this folder

`apps/api/nest-cli.json`, `apps/api/src/` and the Docker files stay as they are. The deliberate breaks of section 2 are undone and never committed.

## 1. The test

- [ ] 1.1 In `build-output.integration.spec.ts`, add a local helper that lists the files of a directory, subdirectories included, and returns each relative path with a SHA-256 hash of the file's bytes. It takes files of every extension, because a data file that the `*.json` glob does not match must be seen too. It skips names that start with a dot (`.DS_Store`). `getSqlFileSet` stays: it reads names only, of one extension. Hashes keep the seed rows out of a failure message.
- [ ] 1.2 Add the test "holds every seed data file of the source folder unchanged" to the `API build output` block. It reads `src/database/data` (resolved from `process.cwd()`, as `MIGRATIONS_FOLDER` is) and `database/data` below the `outputDirectory` that `beforeAll` already made; it does not call `buildApi` again. It expects at least one source file, then expects the two results to be equal.

## 2. See it fail

The test is green on `main`'s code, so each break shows that it guards something. Run `pnpm --filter @supertool/api exec vitest run test/integration/build-output.integration.spec.ts` after each break, keep the failure message for the PR body, and undo the break.

- [ ] 2.1 Missing file: change the `database/data` glob in `nest-cli.json` so that it matches nothing. The new test fails and the migration tests stay green.
- [ ] 2.2 Other content: in the test, append a byte to the built data file before the comparison. The new test fails.
- [ ] 2.3 No source file: point both directories of the test at empty ones. The new test fails on the "at least one file" expectation, not on the comparison.
- [ ] 2.4 `git diff origin/main --stat -- apps` lists only `build-output.integration.spec.ts`, and the spec is green.

## 3. Docs

- [ ] 3.1 `docs/ai/knowledge/testing.md`, the `build-output.integration.spec.ts` line: the build holds every migration and every seed data file.
- [ ] 3.2 `DEBT-04`, row 20: the verdict becomes "done in #223: …", with one clause on what the spec compares.
- [ ] 3.3 `ws4-sdd.md`, backlog row 15: add `**Done:** #223.` after "Tests only."

## 4. Archive and gates

- [ ] 4.1 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-build-output-seed-data/`. There is no delta to apply.
- [ ] 4.2 `pnpm turbo run test --filter=@supertool/api --force` (the other integration specs need Docker).
- [ ] 4.3 `pnpm gates` is green on the last commit of the branch. Keep its last line for the PR body.
- [ ] 4.4 PR body notes: the message of 2.1, the results of 2.2 and 2.3, the last line of 4.3, and a `Knowledge delta:` line that names `docs/ai/knowledge/testing.md`.
