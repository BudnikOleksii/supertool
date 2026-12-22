# Tasks

Read `design.md` first. Scenario names refer to `specs/settings/spec.md`.

Files that change:

- `apps/api/src/modules/users/dtos/update-user.dto.ts` and `update-user.dto.spec.ts`
- `apps/api/src/modules/users/users.service.spec.ts`
- `apps/api/src/shared/dtos/dto-openapi-drift.spec.ts`
- `apps/api/test/integration/users-profile.integration.spec.ts`
- `apps/api/AGENTS.md` (one sentence)
- `packages/shared/src/generated/types.gen.ts` (regenerated, never edited by hand)
- at archive time, `docs/specs/settings/spec.md` and this folder

## 1. Drift spec: recognise an optional `@ValidateIf`

- [x] 1.1 Test: in `dto-openapi-drift.spec.ts`, a new fixture DTO with an `@ApiPropertyOptional` property under `@ValidateIf((_dto, value) => value !== undefined)` reports no drift. Fails before 1.3.
- [x] 1.2 Test: a fixture whose `@ValidateIf` condition returns `true` for `undefined`, documented as optional, still reports the required mismatch. This guards 1.3 against accepting every `@ValidateIf`.
- [x] 1.3 Implement design §2. Leave the existing fixtures and expected messages unchanged.

## 2. `firstName: null` is rejected

- [x] 2.1 HTTP case in `users-profile.integration.spec.ts`: set `Ann` / `Smith`, PATCH `{ firstName: null }`, expect 400 with `ErrorCode.ValidationError`; `readProfile` still shows `firstName: 'Ann'`, `lastName: 'Smith'`, `name: 'Ann Smith'` (scenario "A null first name is rejected"). Fails on `main`: 200.
- [x] 2.2 Test in `update-user.dto.spec.ts`: `{ firstName: null }` yields a validation error on `firstName`. Fails on `main`: no error.
- [x] 2.3 Implement design §1. Tests 2.1 and 2.2 pass; the existing "leaves the name fields undefined when the payload has none" and the whole drift spec stay green.

## 3. `lastName: null` clears the last name

- [x] 3.1 Test in `update-user.dto.spec.ts`: the Swagger metadata of `lastName` has `nullable: true`, and that of `firstName` does not. Fails on `main` for `lastName`.
- [x] 3.2 Implement design §3 in the DTO.
- [x] 3.3 Test in `update-user.dto.spec.ts`: `{ lastName: null }` validates and the instance holds `null`. Regression guard, passes on `main`.
- [x] 3.4 Test in `users.service.spec.ts`, in "UsersService cleared last name": `update` with `{ lastName: null }` over `Ann` / `Smith` calls `updateScoped` with `{ lastName: null, name: 'Ann' }`. Regression guard; write it after 3.2 so that it type-checks.
- [x] 3.5 HTTP case: set `Ann` / `Smith`, PATCH `{ lastName: null }`, expect 200 with `lastName: null` and `name: 'Ann'`; `readProfile` shows the same with `firstName: 'Ann'` (scenario "A null last name clears the last name"). Assert `toBeNull()`. Regression guard, passes on `main`.

## 4. A field left out keeps its value

- [x] 4.1 No new test: the existing HTTP cases "trims a padded first name sent alone and keeps the stored last name" and "leaves the stored names unchanged when a PATCH carries no name field" cover it. Confirm that they stay green and unchanged.

## 5. Contract and docs

- [x] 5.1 `pnpm turbo run generate:client --force`. The only diff under `packages/shared/src/generated` is `UpdateUserDto.lastName?: string | null`. PR body: drift class `additive-only`.
- [x] 5.2 In `apps/api/AGENTS.md`, "DTOs and the generated client", update the sentence about `dto-openapi-drift.spec.ts`: a property is optional with `@IsOptional`, or with a `@ValidateIf` that skips `undefined`; the second form is for an optional field that must reject `null`.
- [x] 5.3 Note for the PR body: `Knowledge delta:` names `apps/api/AGENTS.md`, and the test split of design §4 is stated.

## 6. Archive

- [x] 6.1 Apply the delta to `docs/specs/settings/spec.md`: add the new requirement and replace the modified one.
- [x] 6.2 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-reject-null-first-name/`, and fix the relative link to the design of #111 in `proposal.md`.

## 7. Gates

Export the placeholder environment of the top-level `env:` block of `.github/workflows/ci.yml` first (phase rules). The integration specs need Docker.

- [x] 7.1 `pnpm turbo run test --filter=@supertool/api --force`
- [x] 7.2 `pnpm lint --force`, `pnpm type-check --force`, `pnpm fmt:check`, `pnpm lint:arch`
- [x] 7.3 `pnpm stylelint --force`, `pnpm test --force`, `pnpm build --force`
- [x] 7.4 `pnpm afk:specs check`
