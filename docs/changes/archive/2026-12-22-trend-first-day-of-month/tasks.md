# Tasks

Scenario names refer to `specs/dashboard/spec.md`. Every step is test-first: write the test, see it fail for the stated reason, then make it pass. A test marked "regression guard" passes on `main`; do not contrive a failure for it, and name it as a guard in the PR body.

Files that change:

- `apps/api/src/shared/validators/is-first-day-of-month.decorator.ts` and `is-first-day-of-month.decorator.spec.ts` (new)
- `apps/api/src/shared/validators/is-calendar-date.decorator.ts` (exports its predicate, same behaviour)
- `apps/api/src/modules/analytics/dtos/find-trend-query.dto.ts` and `find-trend-query.dto.spec.ts`
- `apps/api/test/integration/analytics-cache.integration.spec.ts`
- at archive time, `docs/specs/dashboard/spec.md` (new) and this folder

## 1. Validator

- [x] 1.1 Spec with a fixture DTO, as in `is-bounded-date-range.decorator.spec.ts`: a table of `2024-03-02`, `2024-03-10`, `2024-03-11`, `2024-03-21`, `2024-03-31` and `2024-02-29` is rejected on the decorated property, and the message contains the property name (scenario "Every day except the first is rejected"). Fails on `main`: the validator does not exist.
- [x] 1.2 Same spec: `2024-03-01` and `2024-12-01` are accepted; `2024-3-1`, `2024-02-30` and a non-string value give no error from this validator, because `@IsString`, `@Matches` and `@IsCalendarDate` report them.
- [x] 1.3 In `is-calendar-date.decorator.ts`, move the inline check into an exported predicate `checkIsCalendarDateValue = (value: unknown): value is string => typeof value === 'string' && checkIsCalendarDate(value)`, and make `IsCalendarDate` use it. No behaviour change; the existing DTO specs guard it.
- [x] 1.4 Implement the property decorator `IsFirstDayOfMonth` in the shape of `is-calendar-date.decorator.ts`, with the name `isFirstDayOfMonth` and a `defaultMessage` built from `args.property` (`dateFrom must be the first day of a month`). It returns `true` for a value that fails `checkIsCalendarDateValue`, imported from `./is-calendar-date.decorator`; otherwise it checks that the string ends with `-01`. No `Date` and no timezone math. Do not import `@supertool/shared` in this file: `api-boundaries/shared-imports` counts every such import in production code of `apps/api`, the count is at its limit (62 of 62), and a limit is never raised. The spec files may import it (T-76).
- [x] 1.5 Run `pnpm lint:arch`: green, with `architecture-limits.json` unchanged.

## 2. Trend query DTO

- [x] 2.1 The `validateQuery` helper of `find-trend-query.dto.spec.ts` returns only property names. Add a second helper there that returns each error's `property` with its constraint names (the keys of `constraints`), for this step and 2.3. Then the test: `dateFrom: '2024-03-15'` with `dateTo: '2025-02-28'` gives exactly one error, on `dateFrom`, whose only constraint is `isFirstDayOfMonth`. Fails on `main`: no error.
- [x] 2.2 Add `@IsFirstDayOfMonth()` to `dateFrom` of `FindTrendQueryDto`, and to nothing else. Leave `@ApiProperty` unchanged, so the contract does not change.
- [x] 2.3 Tests, `2024-3-1` and `2024-02-30` are rejected on `dateFrom` without the constraint `isFirstDayOfMonth` (scenario "A value that is not a calendar date is reported only as such"). Regression guard.
- [x] 2.4 Change the reversed-window test to `dateFrom: '2025-03-01'`, `dateTo: '2025-02-28'`: its current `dateFrom` (`2025-02-28`) would now break two rules. Assert `['dateTo']` exactly, there and in the maximum-range test (scenario "The order and the maximum range still apply"). Regression guard.

## 3. HTTP

Add a new `describe` for the trend window to `analytics-cache.integration.spec.ts`. That file already boots the app over HTTP, holds the range test of the summary endpoint and has the helpers `registerCurrencyUser` and `seedExpense` (which books on 2040-01-10), so no second container is needed.

- [x] 3.1 Test, `GET /api/v1/analytics/trend?dateFrom=2040-01-15&dateTo=2040-02-29` answers `HTTP_STATUS_CODE.BadRequest` with `ErrorCode.ValidationError`, and an entry of `details.messages` contains `dateFrom` (scenario "A dateFrom inside a month is rejected"). Without step 2.2 it fails with 200; check this once by removing the decorator, then restore it.
- [x] 3.2 Test, the same request with `dateFrom=2040-01-01` answers 200 with the two months and string amounts of the scenario "A dateFrom on the first day of a month is accepted". Regression guard.

## 4. Archive

- [x] 4.1 Create `docs/specs/dashboard/spec.md` (`docs/sdd/spec.md` §9.1 format): title `# Dashboard`; a one-paragraph `## Purpose` (the analytics of a signed-in user for a chosen period: summary, breakdown, trend, daily spending and top categories; the file holds the requirements added by stories so far, and the ARCH-08 slice migrations add the baseline); `## Requirements` with the requirement of the delta, unchanged.
- [x] 4.2 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-trend-first-day-of-month/` and add one `../` to the two `../../modernization/` links in `proposal.md`.

## 5. PR body notes

- [x] 5.1 State which tests fail on `main` and which are regression guards (2.3, 2.4, 3.2), and `Knowledge delta: none` (no living document describes the window rules of the trend; T-68 already records the decision).
- [x] 5.2 State the drift class `no-op`, after the build of gate 6.3 and `pnpm --filter @supertool/shared generate:client` leave `packages/shared/src/generated/` without a diff.

## 6. Gates

Export the placeholder environment of the top-level `env:` block of `.github/workflows/ci.yml` first (phase rules). The integration specs need Docker.

- [x] 6.1 `pnpm turbo run test --filter=@supertool/api --force`
- [x] 6.2 `pnpm lint --force`, `pnpm type-check --force`, `pnpm fmt:check`, `pnpm lint:arch`
- [x] 6.3 `pnpm stylelint --force`, `pnpm test --force`, `pnpm build --force`
- [x] 6.4 `pnpm afk:specs check`
