# Tasks

Scenario names refer to `specs/settings/spec.md` and `specs/categories/spec.md`. Every step is test-first: write the test, see it fail for the stated reason, then make it pass. A test marked "regression guard" passes on `main`; do not contrive a failure for it, and name it as a guard in the PR body.

Files that change:

- `apps/api/src/modules/users/dtos/update-user.dto.ts` and `update-user.dto.spec.ts`
- `apps/api/src/modules/transaction-categories/dtos/update-category.dto.ts` and `update-category.dto.spec.ts` (new)
- `apps/api/src/shared/dtos/dto-openapi-drift.spec.ts` (messages only)
- `apps/api/test/integration/users-profile.integration.spec.ts` and `transaction-categories.integration.spec.ts`
- `docs/modernization/tasks/DEBT-04-api-robustness-tests.md`
- at archive time, `docs/specs/settings/spec.md`, `docs/specs/categories/spec.md` (new) and this folder

## 1. Profile update

- [ ] 1.1 HTTP cases in `users-profile.integration.spec.ts`, one per field: store `locale: 'uk'`, `defaultCurrency: 'UAH'` and `onboardingCompleted: true` (none is the default of a new user), then PATCH only that field as `null`. Expect 400 with `ErrorCode.ValidationError`, and `readProfile` still shows all three stored values (scenarios "A null locale is rejected", "A null onboarding flag is rejected", "A null default currency is rejected"). Fail on `main`; from reading the code, 500, 500 and 200. Record the status each request really got before step 1.3, for the PR body.
- [ ] 1.2 Cases in `update-user.dto.spec.ts`: `null` for each of the three fields gives an error on exactly that field. Fail on `main`: no error.
- [ ] 1.3 In `update-user.dto.ts`, replace `@IsOptional()` with `@ValidateIf((_dto, value) => value !== undefined)` on `locale`, `defaultCurrency` and `onboardingCompleted`. Write the condition inline, as on `firstName`; `lastName` keeps `@IsOptional()`. Leave every `@ApiPropertyOptional` unchanged.
- [ ] 1.4 HTTP case: with the three values of 1.1 stored, PATCH only `firstName`; the response is 200 and all three are unchanged (scenario "Only a name is sent"). Regression guard.
- [ ] 1.5 DTO case: a payload without the three fields validates and leaves them `undefined`. Regression guard. The existing `lastName: null` cases stay green and unchanged.

## 2. Category update

- [ ] 2.1 HTTP case in `transaction-categories.integration.spec.ts`: create a parent and a child, PATCH the child with `name: null`. Expect 400 with `ErrorCode.ValidationError`, and the listed child still has its name and parent (scenario "A null category name is rejected"). Fails on `main`; from reading the code, 500. Record the real status before step 2.3.
- [ ] 2.2 New `update-category.dto.spec.ts`, with a `validateBody` helper as in `update-user.dto.spec.ts`: `{ name: null }` gives an error on exactly `name`. Fails on `main`: no error.
- [ ] 2.3 In `update-category.dto.ts`, replace `@IsOptional()` with the same `@ValidateIf` on `name` only; `parentId` keeps `@IsOptional()`.
- [ ] 2.4 HTTP cases: PATCH the child with only a new `name`, the parent is kept (scenario "Only the name is sent"); PATCH a child with only `parentId: null`, it becomes a top-level category and keeps its name (scenario "A null parent moves the category to the top level"). Regression guards.
- [ ] 2.5 DTO case: `{ parentId: null }` validates, `parentId` stays `null` and `name` is `undefined`. Regression guard.

## 3. Message of the drift spec

- [ ] 3.1 In `dto-openapi-drift.spec.ts`, first change the two expected messages: `DriftedFixtureDto.amount: the validators treat it as optional but @ApiProperty documents it as required` and `RequiredValidateIfFixtureDto.name: the validators treat it as required but @ApiProperty documents it as optional`. They fail against the current message.
- [ ] 3.2 Change the message in `getPropertyDriftList` to match. The detection logic does not change, and the test over every DTO stays green after 1.3 and 2.3.

## 4. DEBT-04

- [ ] 4.1 In "Items from PR reviews (2026-12-22)", replace the whole "Open question for the owner" paragraph with the decision: `defaultCurrency: null` is rejected with 400 (owner, 2026-12-22), the column and the responses stay nullable. Set the status of items 14, 15 and 16 to fixed in #145, and adjust the sentence above the table that calls the first two story candidates.

## 5. Archive

- [ ] 5.1 Append the requirements of `specs/settings/spec.md` to `docs/specs/settings/spec.md`.
- [ ] 5.2 Create `docs/specs/categories/spec.md` (`docs/sdd/spec.md` §9.1 format): title `# Categories`; a one-paragraph `## Purpose` (the income and expense categories of a signed-in user and their hierarchy; the file holds the requirements added by stories so far, and the ARCH-08 slice migrations add the baseline); `## Requirements` with the requirements of the delta, unchanged.
- [ ] 5.3 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-reject-null-optional-fields/` and add one `../` to the `../../modernization/` link in `proposal.md`.

## 6. PR body notes

- [ ] 6.1 State what `main` answered to each `null` request (1.1, 2.1), and name the regression guards (1.4, 1.5, 2.4, 2.5).
- [ ] 6.2 `Knowledge delta: none`: `apps/api/AGENTS.md` already describes `@ValidateIf` for an optional field that must reject `null`. Check that this is still true.
- [ ] 6.3 State the drift class `no-op`, after `pnpm turbo run generate:client --force` leaves `packages/shared/src/generated/` without a diff.

## 7. Gates

Export the placeholder environment of the top-level `env:` block of `.github/workflows/ci.yml` first (phase rules). The integration specs need Docker.

- [ ] 7.1 `pnpm turbo run test --filter=@supertool/api --force`
- [ ] 7.2 `pnpm lint --force`, `pnpm type-check --force`, `pnpm fmt:check`, `pnpm lint:arch`
- [ ] 7.3 `pnpm stylelint --force`, `pnpm test --force`, `pnpm build --force`
- [ ] 7.4 `pnpm afk:specs check`
