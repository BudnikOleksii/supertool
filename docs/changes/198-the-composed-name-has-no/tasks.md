# Tasks

Story: #198

Each test is marked **fails on `main`** or **regression guard**. A guard is seen to fail once with the named deliberate break, then the break is undone; never commit a break. Keep the results for the PR body. Scenario names refer to `specs/settings/spec.md`.

Files that change:

- `packages/shared/core/src/primitives/full-name/full-name.ts` and `full-name.test.ts`
- `apps/api/src/modules/users/users.service.spec.ts` (the service itself does not change)
- `apps/api/test/integration/users-profile.integration.spec.ts`
- `docs/specs/settings/spec.md`, `docs/modernization/workstreams/ws4-sdd.md`, and this folder

## 1. Tests first

Write 1.1 to 1.7 and run them before section 2.

`full-name.test.ts`, in `describe('composeFullName')`:

- [ ] 1.1 Whitespace inside a part becomes one space: `('Ann  Marie', 'Smith')` gives `'Ann Marie Smith'`, `('Ann', 'van \t Dyke')` gives `'Ann van Dyke'`. **Fails on `main`** (B1).
- [ ] 1.2 Whitespace where the parts meet becomes one space: `('Ann ', 'Smith')` and `('Anna', ' Smith')` give one space. **Fails on `main`** (B1, B2).
- [ ] 1.3 No whitespace at the ends: `('  Ann', 'Smith  ')` gives `'Ann Smith'`. **Regression guard** (B1). Deliberate break: remove `.trim()` from the new code.
- [ ] 1.4 A part that is only whitespace adds nothing: `('Ann', '   ')` gives `'Ann'`, `('   ', 'Smith')` gives `'Smith'`, `('  ', ' ')` gives `''`. **Regression guard** (B3), same break. The existing cases for `null`, `undefined` and `''` stay unchanged.

`users.service.spec.ts`, next to "merges a partial first-name PATCH over the stored last name before composing":

- [ ] 1.5 `update` with only `{ firstName: 'Anna' }`: over a stored `lastName: ' Smith '`, `updateScoped` gets exactly `{ firstName: 'Anna', name: 'Anna Smith' }`, **fails on `main`** (B2); over a stored `lastName: '  '` it gets `{ firstName: 'Anna', name: 'Anna' }`, **regression guard** (B3), same break as 1.3 (scenario "A stored last name of only whitespace adds nothing").

`users-profile.integration.spec.ts`, in `describe('users profile name normalisation …')`; needs Docker:

- [ ] 1.6 Scenario "Whitespace inside the parts becomes one space in the display name only": assert the three name fields in the PATCH response and in `readProfile`. **Fails on `main`** on `name`; the assertions on `firstName` and `lastName` are the **regression guard** of A2. Deliberate break: collapse whitespace in `trimValue` (`apps/api/src/shared/transforms/trim-value.ts`).
- [ ] 1.7 Scenario "A stored last name with whitespace around it composes a clean display name". Register with `{ ...buildTestUser('<suffix>'), lastName: ' Smith' }`: the sign-up endpoint does not trim. First assert that `readProfile` returns `lastName: ' Smith'`, so the test cannot pass on a clean row; if sign-up turns out to clean the value, write the row with a `pg` pool instead, as `delete-account.integration.spec.ts` opens and closes one. Then PATCH only `{ firstName: 'Anna' }` and assert the response and `readProfile`. **Fails on `main`** (B2).

## 2. Implementation

- [ ] 2.1 `composeFullName` replaces every run of whitespace in the joined string with one space (`/\s+/gu`), then trims. The cleaning stays in this function, not in its callers. `splitFullName` does not change.
- [ ] 2.2 Every test of section 1 is green, then run the guards against their breaks.

## 3. Contract, docs and archive

- [ ] 3.1 `pnpm generate:client`, then `git status --porcelain` shows no change of generated code. PR body: drift class `no-op`.
- [ ] 3.2 Row 12 of the pilot backlog in `docs/modernization/workstreams/ws4-sdd.md`: add `**Done:** #198` in the form of the rows above it (the PR number is added once it exists).
- [ ] 3.3 Archive (`docs/sdd/spec.md` §9.3): replace the requirement "The display name is composed from the trimmed name parts" in `docs/specs/settings/spec.md` with the one of the delta, then move this folder to `docs/changes/archive/<YYYY-MM-DD>-the-composed-name-has-no/`.
- [ ] 3.4 PR body notes: the tests that failed on `main`; the regression guards 1.3, 1.4, the second case of 1.5 and the A2 assertions of 1.6, with their breaks; sign-up now sends the clean `name` too, as the story intends; `Knowledge delta: none`, if still true.

## 4. Gates

Export the placeholder environment of the top-level `env:` block of `.github/workflows/ci.yml` first (phase rules).

- [ ] 4.1 `pnpm turbo run test --filter=@supertool/core --force` and `pnpm turbo run test --filter=@supertool/api --force`
- [ ] 4.2 `pnpm lint --force`, `pnpm type-check --force`, `pnpm fmt:check`, `pnpm lint:arch`
- [ ] 4.3 `pnpm stylelint --force`, `pnpm test --force`, `pnpm build --force`
- [ ] 4.4 `pnpm afk:specs check`
- [ ] 4.5 `git diff origin/main...HEAD --stat` (after `git fetch origin`) lists only the files named at the top.
