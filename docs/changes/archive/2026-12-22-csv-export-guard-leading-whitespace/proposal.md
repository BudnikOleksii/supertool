# CSV export: guard formulas after leading whitespace; never guard Amount

## What and why

The CSV export recognises a spreadsheet formula only by the first character of a field, so a transaction note such as ` =HYPERLINK(...)` is exported unguarded, and a spreadsheet app that trims the space evaluates it. This change looks at the first non-whitespace character instead, and stops applying the guard to `Amount`, which holds a server-formatted money string.

This is a behaviour change of the export output. The delta is in [`specs/import-export/spec.md`](specs/import-export/spec.md) (capability `import-export`, T-56). The living spec `docs/specs/import-export/spec.md` does not exist yet: archiving this change creates it with only the requirements of this story, as #111 did for `settings`.

The issue asks for the note `No spec delta` when no capability spec exists. That is not followed: `docs/sdd/spec.md` §9.2 requires a delta for every behaviour change, and `pnpm afk:specs check` accepts a folder without one only with a "no behaviour change" statement, which would be false here.

## Source

- Story: [issue #138](https://github.com/BudnikOleksii/supertool/issues/138). The behaviours and acceptance criteria are there.
- Origin: item 5 of [`DEBT-04`](../../../modernization/tasks/DEBT-04-api-robustness-tests.md) (the issue names the file `DEBT-04-api-debt.md`, which does not exist).
- Pilot story 4 in [`ws4-sdd.md`](../../../modernization/workstreams/ws4-sdd.md), "Pilot backlog".

## Out of scope

- The JSON export, the import, the frontend and `apps/api/src/auth/**`.
- The OpenAPI contract: no DTO or controller changes, so the drift class of the generated client is `no-op`.
- New trigger characters: the set stays `=`, `+`, `-`, `@`, tab and CR.

## Story candidates

- The CSV import does not remove the guard that the export adds (`parseRowName`, `apps/api/src/modules/transactions/transactions-import.service.ts:115`). From reading the code, a category named `=Food` is exported as `'=Food`, and importing that file yields a category `'=Food` and rows that are not recognised as duplicates. This exists on `main` and is not made worse here: category names are stored trimmed, so the new rule reaches only `Note`, which the import does not read.
