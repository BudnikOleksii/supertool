# Design

## 1. `ErrorCatcher` lives in `@supertool/port-fakes`

Two slices need it, and a slice never imports another one (T-43), so a slice cannot own it. `@supertool/port-fakes` is the test-only package that both already declare, the lint rules let only test files import it, and it holds `prepareDeferred`, a helper that is no port fake either.

The package gets React as a library. Its workspace edge stays `core` only, so the package map does not change. All its users have React.

Rejected: `@supertool/lib`, because running code could then import a test helper; `packages/features/src/test-support/`, because every directory there is a slice.

## 2. When a spec stops the job of due transactions

The check reads all rules with a plain `SELECT`, which waits for no row lock and writes no log line. Only a rule with a due date makes it lock a row, insert transactions and possibly log. So a spec stops the job when both are true:

- it stores a rule that is due, or becomes due, while the test runs;
- it counts blocked connections or log lines, or decides itself when a check runs.

`delete-category-race.integration.spec.ts` counts blocked connections, but its only rules start in 2099, so the job never waits there. The import specs store no rule at all.
