---
id: DEBT-02
title: Carried-over debt — import and seed engine correctness
workstream: backlog
status: issue
issue: 239
depends_on: [ARCH-10]
touches: [apps/api/src/database/seeds/, apps/api/src/shared/transaction-import/, apps/api/src/modules/transactions/, packages/features/src/transactions-import/]
size: L
human_gate: false
---
## Goal
Fix the known correctness gaps of the ingest engine (shared by the boot seed and the user-facing import) in one pass, the next time the engine is opened.

## Context
- Carried over from the BMAD ledger by AI-03 so nothing is lost when BMAD is retired. None of these items blocks the shipped PoC; each has a conditional trigger.
- Sources (archived, read-only): `docs/history/bmad/implementation-artifacts/deferred-work.md` (the ledger), the epic retros `epic-5…7-retro-*.md` in the same folder, and the story files named in each item.
- Each item was open on `main` at `fc075f3` (2026-12-20). Re-verify an item against the code before you work on it.

## Human gate
Triage is done (2026-12-21): the verdicts are in the tables below. `human_gate` is off; work follows the verdicts.

## Triage (2026-12-21)
Triage rules (owner, 2026-12-21; decisions T-66, T-67 and T-68 in [decisions.md](../decisions.md)): frontend debt is not fixed on its own, it travels with the slice or wave that moves its code and becomes an acceptance item there; an item already fixed on `main` is closed with its evidence; code work happens only in separate stories or cards, never on a whole DEBT card at once. Every item was re-verified against `main` at `5c0a3a7` on 2026-12-21.
- **The engine (items 1–13) was frozen until ARCH-10** (T-66): it is a size-L job with two open product decisions (items 1 and 2), it blocks nothing, and the owner does not plan to extend the import before the migration ends. The card was `blocked` on ARCH-10. Items 1 and 2 have their decision since 2026-12-26 (below).
- **The import page UI (items 14–23) moves to the `transactions-import` slice of ARCH-08.** Done there in PR B; the code is in `packages/features/src/transactions-import/`. Before that, since the ledger was written its components moved to `apps/money-tracker/src/components/transaction-import/`, the flow hook to `apps/money-tracker/src/hooks/use-import-flow.ts` and the helpers to `apps/money-tracker/src/utils/transaction-import/`.
- Same root cause: items 8, 9 and 12 (the seed path skips the row validation the import has); item 3 and DEBT-03 #1, #3, #4 (check-then-write races); item 10 and DEBT-03 #2 (boot races); item 2 also explains the preview under-count.

## Decisions on items 1 and 2 (owner, 2026-12-26)
- **Item 1, the import key.** The key is the content of the row plus its ordinal among the identical rows of the file, and no longer its position in the file. The keys that exist get a one-time migration.
- **Item 2, the resolution of names.** A category resolves by (name, type), a subcategory by (parent, name, type). Transactions that are already mislinked are only counted and shown to the owner; the change does not repair them.

ARCH-10 is done, so the freeze of T-66 is over and the card can start. ARCH-10 moved the pure rules of the engine, with their specs, from `src/database/seeds/` to `src/shared/transaction-import/` and changed nothing in them.

## Items — engine (API)
| # | Item | Origin | Where | Verdict |
|---|---|---|---|---|
| 1 | Import dedup is positional: `buildImportKey` hashes `rowIndex`, so an edited re-export (row inserted, removed or reordered) re-imports the whole shifted tail. The UI hint already says so (`messages/en/transactions-import-page.json`). What is left is the decision on a content-only key (and on identical rows inside one file). | 5-1 | `shared/transaction-import/build-import-key.ts`, `transactions-import.service.ts` | fixed (#341): the key is the content of the row plus its ordinal among the identical rows of the file. A migration converts the old keys that it can prove; a transaction that was edited keeps its old key, and the import compares both kinds. |
| 2 | Category resolution is by name only and is now reachable with arbitrary user input: a subcategory name under two parents mis-links transactions; a name used as both income and expense gets the first-seen type; children inherit the parent type; preview can under-count categories to create. Resolve child ids by (parent, name) and key the hierarchy by (name, type). | 5-1, 2-1 | `seeds/seed-transactions.ts`, `shared/transaction-import/derive-category-hierarchy.ts` | fixed (#340): the import, the boot seed and the preview resolve a main category by (name, type) and a subcategory by (parent, name, type), with the keys of `shared/transaction-import/category-key.ts`. Transactions that were linked wrongly before are counted by `db:count-wrong-links` and not repaired. |
| 3 | Concurrent imports for the same user can deadlock on category creation inside the import transaction; the loser gets a 500. Add a per-user advisory lock or a sorted insert order. | 5-1 | `modules/transactions/transactions.repository.ts` | fixed (#342): the imports of one user run one after the other. `seedTransactions` takes an advisory lock of the user (`database/run-with-user-import-lock.ts`) before it reads or writes. |
| 4 | The row-error list is capped at 50 with no total count or truncation marker (response-contract change + client regeneration). | 5-1 | `transactions-import.service.ts` | fixed (#344, #345): the answer has the total number of errors, `details.rowErrorCount`, next to the list of at most 50, and the screen says "Showing the first 50 of 60 errors." when the list does not hold all of them. |
| 5 | Amounts with more than two decimals are rounded half-up. The UI hint documents the rounding, but the API row-error text still promises "at most two decimal places". Align the message. | 5-1 | `transactions-import.service.ts`, `shared/transaction-import/convert-amount.ts` | fixed (#343): an amount is still rounded half up, and the error text says that it must be greater than 0 after rounding to two decimal places. |
| 6 | `insertTransactionRows` runs its batches with `Promise.all` inside a single-connection transaction: no real parallelism, and a failure cascades `25P02` noise over the root error. Make the loop sequential. | 5-1 | `seeds/seed-transactions.ts` | fixed (#342): the batches are inserted one after the other, and nothing is sent after the first error. |
| 7 | `import_key` is nullable with a plain `uniqueIndex`, so NULL-key rows bypass `ON CONFLICT DO NOTHING`. Consider a partial unique index `WHERE import_key IS NOT NULL`. | 2-1 | `database/schemas/transactions.ts` | closed, no code (#341): the import and the seed always write a key, so no row of theirs bypasses the conflict check. A row without a key was entered by hand, and two equal ones have to be possible. Postgres treats NULL values as different, so the partial index would accept and refuse the same rows. |
| 8 | `normalizeTransactionType` maps every non-"Income" string to `expense`. Reachable only from the boot seed: the import validates the type per row first. Throw on an unknown type in the seed path. | 2-1 | `shared/transaction-import/normalize-transaction-type.ts` | fixed (#343): `normalizeTransactionType` throws on an unknown type, and the boot seed checks every row with the check of the import (`shared/transaction-import/parse-import-rows.ts`) before its first write. |
| 9 | `convertAmountToString` has no NaN / negative / zero guard. Reachable only from the boot seed (the import reports a per-row error): a bad seed amount aborts the whole run through the `CHECK (amount > 0)` constraint. | 2-1 | `shared/transaction-import/convert-amount.ts` | fixed (#343): the boot seed uses the check of the import, so a wrong amount is refused before the first write of the seed, with the row and the field in the error. `convertAmountToString` itself has no guard; the amount of a checked record is a string. |
| 10 | Operator creation is not atomic across `signUpEmail` and role promotion; two concurrent boots could race. | 2-1 | `seeds/seed-operator.ts` | fixed (#342): the migrations and the seed of a start each hold a lock (`database/run-with-start-lock.ts`), so two starts run one after the other. The sign-up itself stays without a transaction; the next start creates a missing credential account, role, currency and onboarding. |
| 11 | Seed report counters can misattribute on an interrupted partial re-run (cosmetic). | 2-1 | `seeds/seed-transactions.ts` | fixed (#342): the boot seed is one transaction, so an interrupted run leaves no rows, and the report is logged after the commit. |
| 12 | `parseSeedDate` accepts impossible calendar days (`2025-02-30`); Postgres rejects them at insert. Seed-only: the import path is guarded by `checkIsCalendarDate`. | 6-3 (retro 6) | `shared/transaction-import/parse-seed-date.ts` | fixed (#343): `parseSeedDate` throws on a day that does not exist, for the import and for the seed. |
| 13 | No binding between preview and execute: if the dataset changes in between, the "Import N transactions" count and the disable-gate are stale. Needs a server-side preview token. | 5-2 | `packages/features/src/transactions-import/ui/import-flow/use-import-flow.ts` + API | fixed (#344, #345): the preview returns a `previewToken`, and an import with a token answers 409 and stores nothing when it would not do what the preview said. The screen sends the token of the preview that the user sees. After a 409 it says that nothing was imported and shows a new preview of the same file, which the user confirms again. |

## Items — import page UI (advisory findings of the 5-2 review, retro 5)
| # | Item | Verdict |
|---|---|---|
| 14 | Drag-over state flickers when the pointer moves over child elements. | fixed: the zone counts the elements a drag entered and left, so it needs no `relatedTarget` (ARCH-08 PR B) |
| 15 | Size copy mixes MiB and MB. | fixed: sizes and the limit go through one formatter in decimal units, so 5 MiB reads as 5.2 MB (ARCH-08 PR B) |
| 16 | Result panel uses future-tense, near-duplicate copy. | fixed: the report has its own text for names that look alike (ARCH-08 PR B) |
| 17 | The file input is hidden with `display: none` (accessibility). | fixed: the field is hidden visually only, and the zone shows its focus (ARCH-08 PR B) |
| 18 | No window-level drop guard: dropping a file outside the zone navigates the browser to it. | fixed: a guard on the window ignores a file that no zone accepts (ARCH-08 PR B) |
| 19 | `preventDefault` still runs while the zone is disabled. | fixed: a locked zone does not accept the drag; the guard of #18 keeps the browser from opening the file (ARCH-08 PR B) |
| 20 | Possible React key collisions in the row-error / near-duplicate lists. | closed, no code: the keys of these two lists are unique by the contract. There is one cluster per `normalizedKey`, and an error text holds the number of its row (ARCH-08 PR B). The lists of categories to create may hold a name more than once since #340, so their React key also counts the occurrence (#340) |
| 21 | `getFileExtension` edge case: a dot-only name (`.json`). Upper case and no-extension names are handled and tested. | fixed: a name without a base is rejected, like `extname` on the server does (ARCH-08 PR B) |
| 22 | The in-flight guard still allows a fast second click. | fixed: a ref lets one step run at a time (ARCH-08 PR B) |
| 23 | Untested branches listed in the 5-2 review. | fixed: tests for a locked zone, a rejected file that was dropped, several files, and rejected actions (ARCH-08 PR B) |

The 5-2 story file (`docs/history/bmad/implementation-artifacts/5-2-standalone-import-page.md`) has the detail for items 14–23.

## Acceptance criteria
- Items 1 and 2 have an explicit decision recorded here before any code (done 2026-12-26).
- Every item is either fixed with a test, or closed with a one-line reason in this card.
- A contract change regenerates the client and passes the drift gate.
