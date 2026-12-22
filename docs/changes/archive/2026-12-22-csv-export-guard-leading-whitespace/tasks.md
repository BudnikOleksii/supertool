# Tasks

Scenario names refer to `specs/import-export/spec.md`. Every step is test-first: write the test, see it fail for the stated reason, then make it pass. A test marked "regression guard" passes on `main`; do not contrive a failure for it, and name it as a guard in the PR body.

Files that change:

- `apps/api/src/modules/transactions/export/format-transactions-as-csv.ts` and `format-transactions-as-csv.spec.ts`
- at archive time, `docs/specs/import-export/spec.md` (new) and this folder

No HTTP case is added: the behaviour is a pure function of the row, and `transaction-export.integration.spec.ts` already runs the formatter through the service. It stays green and unchanged.

## 1. Guard after leading whitespace

- [x] 1.1 Test, `escapeCsvField(' =1+1')` is `' =1+1` with the guard in front, and through `formatTransactionsAsCsv` a row with that `Note` ends in `,' =1+1` (scenario "A formula after leading whitespace is guarded"). Fails on `main`: no guard.
- [x] 1.2 Table test over the four triggers `=`, `+`, `-`, `@` and the prefixes two spaces, `\u00A0`, `\n` and space + tab: the guard is added and the whitespace kept; the `\n` cases are also quoted (scenario "Every trigger is recognised after any leading whitespace"). Fails on `main`.
- [x] 1.3 Test, `escapeCsvField('  @SUM(A1,A2)')` is `"'  @SUM(A1,A2)"` (scenario "A guarded field is still quoted"). Fails on `main`: quoted without the guard.
- [x] 1.4 Implement in `checkNeedsInjectionGuard`: keep the check of the first character against the current set, and also check the first character after `trimStart()`. The tab and CR rule needs the first check, because `trimStart()` removes them.
- [x] 1.5 Test, `  Lunch`, `a = b` and a single space are unchanged (scenario "A field without a leading trigger is unchanged"; the empty string has a test already). Regression guard.
- [x] 1.6 No new test for "A field that starts with a trigger is guarded": the existing "injection safety" tests and the carriage-return test cover it. They stay green and unchanged.

## 2. Amount is never guarded

- [x] 2.1 Test through `formatTransactionsAsCsv`: a row with `Amount: '-5.00'` contains `,-5.00,` (scenario "An amount that starts with a trigger character is not prefixed"). Fails on `main`: `'-5.00`.
- [x] 2.2 Test through `formatTransactionsAsCsv`: a row with `Amount: '-1,234.56'` contains `,"-1,234.56",` (scenario "An amount that needs quoting is quoted and not prefixed"). Fails on `main`: the guard is inside the quotes.
- [x] 2.3 Implement: separate the quoting from the guard, and write the `Amount` column of a record with quoting only. The value stays a string (hard rule 1). `escapeCsvField` keeps its name and meaning (guard, then quote) for the text columns and the header row.

## 3. Archive

- [x] 3.1 Create `docs/specs/import-export/spec.md` (`docs/sdd/spec.md` §9.1 format): title `# Import and export`; a one-paragraph `## Purpose` (importing transactions from a CSV or JSON file and exporting them to one; the file holds the requirements added by stories so far, and the ARCH-08 slice migrations add the baseline); `## Requirements` with both requirements of the delta, unchanged.
- [x] 3.2 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-csv-export-guard-leading-whitespace/` and add one `../` to the two `../../modernization/` links in `proposal.md`.

## 4. PR body notes

- [x] 4.1 State: which tests fail on `main` and which are regression guards (1.5, 1.6); drift class `no-op`; `Knowledge delta: none` (no living document describes the guard).
- [x] 4.2 List as a checklist item for the owner: the PR has a spec delta although the issue asks for `No spec delta` (reason in `proposal.md`).

## 5. Gates

Export the placeholder environment of the top-level `env:` block of `.github/workflows/ci.yml` first (phase rules). The integration specs need Docker.

- [x] 5.1 `pnpm turbo run test --filter=@supertool/api --force`
- [x] 5.2 `pnpm lint --force`, `pnpm type-check --force`, `pnpm fmt:check`, `pnpm lint:arch`
- [x] 5.3 `pnpm stylelint --force`, `pnpm test --force`, `pnpm build --force`
- [x] 5.4 `pnpm afk:specs check`
