# Tasks

Read `design.md` first. Every step of sections 1 to 3 is test-first: write the test, see it fail for the stated reason, then make it pass. Edit only the files named below. Scenario names refer to `specs/settings/spec.md`.

Files that change: `apps/api/src/modules/users/dtos/update-user.dto.ts`, the new `apps/api/src/modules/users/dtos/update-user.dto.spec.ts`, `apps/api/src/modules/users/users.service.ts`, `apps/api/src/modules/users/users.service.spec.ts`, `apps/api/src/modules/users/users.repository.ts` (one type declaration), `apps/api/test/integration/users-profile.integration.spec.ts`, and at archive time `docs/specs/settings/spec.md` and this folder.

## 1. DTO: trim before validation

Create `update-user.dto.spec.ts` in the style of `apps/api/src/modules/transactions/dtos/bulk-delete-transactions.dto.spec.ts` (`plainToInstance` + `validate`).

- [ ] 1.1 Test: `firstName: '  Ann '` and `lastName: ' Smith  '` validate with no error and the instance holds `'Ann'` and `'Smith'` (scenario "Padded names are stored trimmed"). Fails on `main`: the values keep their padding.
- [ ] 1.2 Test: `firstName: '   '` yields a validation error on `firstName` (scenario "A whitespace-only first name is rejected"). Fails on `main`: it passes `@MinLength`.
- [ ] 1.3 Test: a `firstName` of `NAME_MAX_LENGTH` characters with a space on each side validates and holds the unpadded value (scenario "The length limit applies to the trimmed value"). Fails on `main`: `@MaxLength` rejects it.
- [ ] 1.4 Test: `lastName: '   '` validates and the instance holds `''`; a payload without `firstName` and `lastName` validates and both stay `undefined`; a non-string `firstName` is still rejected (the transform passes non-strings through).
- [ ] 1.5 Implement: add `trimValue` and `@Transform(trimValue)` on `firstName` and `lastName` (design §1). Do not touch the `@ApiPropertyOptional` options or the property types.

## 2. Service: an empty last name becomes NULL

In `users.service.spec.ts`, next to the existing "recomposes name" tests.

- [ ] 2.1 Test: `update` with `{ lastName: '' }` over a stored `Ann` / `Smith` calls `updateScoped` with `{ lastName: null, name: 'Ann' }` (scenarios "An empty last name clears the last name" and "A cleared last name leaves no trailing space"). Fails on `main`: `lastName` is `''`.
- [ ] 2.2 Test: `update` with `{ firstName: 'Ann', lastName: '' }` calls `updateScoped` with `{ firstName: 'Ann', lastName: null, name: 'Ann' }`. Fails on `main` for the same reason.
- [ ] 2.3 Implement in `buildUpdatePatch` (design §2) and widen `UserUpdatePatch` in `users.repository.ts` so that `lastName` may be `null` (type only; no change to `buildUserUpdateValues`).
- [ ] 2.4 The existing tests stay green and unchanged: "passes non-name updates straight through" (scenario "No name field is sent") and "merges a partial first-name PATCH over the stored last name" (scenario "Only the first name is sent", service half).

## 3. Integration through HTTP

In `apps/api/test/integration/users-profile.integration.spec.ts` (needs Docker; recipes in `docs/ai/knowledge/testing.md`). Each case registers its own user with `buildTestUser`.

- [ ] 3.1 Case: PATCH `{ firstName: '  Ann ', lastName: ' Smith  ' }` answers 200 with `firstName: 'Ann'`, `lastName: 'Smith'`, `name: 'Ann Smith'`, and `readProfile` shows the same (scenarios "Padded names are stored trimmed", "Padded names compose a clean display name").
- [ ] 3.2 Case: set `Ann` / `Smith`, then PATCH `{ lastName: '  ' }`: 200 with `lastName: null`, and `readProfile` shows `lastName: null`, `firstName: 'Ann'`, `name: 'Ann'` (scenarios "A whitespace-only last name clears the last name", "A cleared last name leaves no trailing space"). Assert `toBeNull()`, not falsy, so that `''` fails.
- [ ] 3.3 Case: set `Ann` / `Smith`, then PATCH `{ firstName: '   ' }`: 400 with `ErrorCode.ValidationError`, and `readProfile` still shows `firstName: 'Ann'`, `name: 'Ann Smith'` (scenario "A whitespace-only first name is rejected").
- [ ] 3.4 Case: set `Ann` / `Smith`, then PATCH `{ firstName: '  Anna ' }` only: `firstName: 'Anna'`, `lastName: 'Smith'`, `name: 'Anna Smith'` (scenario "Only the first name is sent").
- [ ] 3.5 Case: set `Ann` / `Smith`, then PATCH `{ locale: 'uk' }` only: the three name fields are unchanged (scenario "No name field is sent"). If an existing case already asserts exactly this, extend it instead of adding a duplicate.
- [ ] 3.6 Write 3.1 to 3.4 before the implementation of sections 1 and 2 (or run them once with the two source edits not yet made) and note in the report that each failed on the old code; with the implementation they are green.

## 4. Contract and guard rails

- [ ] 4.1 `pnpm --filter @supertool/shared generate:client`, then `git status --porcelain packages/shared/src/generated` prints nothing. Note for the PR body: drift class `no-op` (spec §3.3, row 5).
- [ ] 4.2 `git diff main --stat` lists only the files named at the top of this file. Nothing under `apps/api/src/auth/`, `apps/money-tracker/`, `apps/api/src/database/` or `packages/`.
- [ ] 4.3 Note for the PR body: `Knowledge delta: none` (no living document describes this behaviour; the new living spec is the archive step, not a knowledge delta).

## 5. Archive

- [ ] 5.1 Create `docs/specs/settings/spec.md` (spec §9.1 format): title `# Settings`, a one-paragraph `## Purpose` (the settings area: profile, change password, delete account; baseline requirements are added by the ARCH-08 slice migrations), and `## Requirements` holding the four requirements of the delta with their scenarios, unchanged.
- [ ] 5.2 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-trim-user-names-server-side/` (spec §9.3).

## 6. Gates

Export the placeholder environment of the top-level `env:` block of `.github/workflows/ci.yml` first (phase rules).

- [ ] 6.1 `pnpm --filter @supertool/api test`: green, including the integration spec.
- [ ] 6.2 `pnpm lint --force`, `pnpm lint:arch`, `pnpm type-check --force`, `pnpm fmt:check`.
- [ ] 6.3 `pnpm stylelint --force`, `pnpm test --force`, `pnpm build --force`.
- [ ] 6.4 `pnpm afk:specs check`.
