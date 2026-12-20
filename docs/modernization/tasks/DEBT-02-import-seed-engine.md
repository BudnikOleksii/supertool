---
id: DEBT-02
title: Carried-over debt — import and seed engine correctness
workstream: backlog
status: todo
depends_on: []
touches: [apps/api/src/database/seeds/, apps/api/src/modules/transactions/, apps/money-tracker/src/app/[locale]/transactions/import/]
size: L
human_gate: true
---
## Goal
Fix the known correctness gaps of the ingest engine (shared by the boot seed and the user-facing import) in one pass, the next time the engine is opened.

## Context
- Carried over from the BMAD ledger by AI-03 so nothing is lost when BMAD is retired. None of these items blocks the shipped PoC; each has a conditional trigger.
- Sources (archived, read-only): `docs/history/bmad/implementation-artifacts/deferred-work.md` (the ledger), the epic retros `epic-5…7-retro-*.md` in the same folder, and the story files named in each item.
- Each item was open on `main` at `fc075f3` (2026-12-20). Re-verify an item against the code before you work on it.

## Human gate
The human triages this card first: for each item, decide do / drop / move into another card. Do not start work on the whole card at once.

## Items — engine (API)
| # | Item | Origin | Where |
|---|---|---|---|
| 1 | Import dedup is positional: `buildImportKey` hashes `rowIndex`, so an edited re-export (row inserted, removed or reordered) re-imports the whole shifted tail. Either accept and say so in the UI, or move to a content-only key (needs a decision on identical rows inside one file). | 5-1 | `seeds/build-import-key.ts`, `transactions-import.service.ts` |
| 2 | Category resolution is by name only and is now reachable with arbitrary user input: a subcategory name under two parents mis-links transactions; a name used as both income and expense gets the first-seen type; children inherit the parent type; preview can under-count categories to create. Resolve child ids by (parent, name) and key the hierarchy by (name, type). | 5-1, 2-1 | `seeds/seed-transactions.ts`, `seeds/derive-category-hierarchy.ts` |
| 3 | Concurrent imports for the same user can deadlock on category creation inside the import transaction; the loser gets a 500. Add a per-user advisory lock or a sorted insert order. | 5-1 | `modules/transactions/transactions.repository.ts` |
| 4 | The row-error list is capped at 50 with no total count or truncation marker (response-contract change + client regeneration). | 5-1 | `transactions-import.service.ts` |
| 5 | Amounts with more than two decimals are silently rounded half-up while the row-error message promises "at most two decimal places". Align the message or document the rounding. | 5-1 | `transactions-import.service.ts`, `seeds/convert-amount.ts` |
| 6 | `insertTransactionRows` runs its batches with `Promise.all` inside a single-connection transaction: no real parallelism, and a failure cascades `25P02` noise over the root error. Make the loop sequential. | 5-1 | `seeds/seed-transactions.ts` |
| 7 | `import_key` is nullable with a plain `uniqueIndex`, so NULL-key rows bypass `ON CONFLICT DO NOTHING`. Consider a partial unique index `WHERE import_key IS NOT NULL`. | 2-1 | `database/schemas/transactions.ts` |
| 8 | `normalizeTransactionType` maps every non-"Income" string to `expense`. Throw (or report per row) on an unknown type. | 2-1 | `seeds/normalize-transaction-type.ts` |
| 9 | `convertAmountToString` has no NaN / negative / zero guard; a bad amount aborts the whole run through the `CHECK (amount > 0)` constraint instead of a per-row error. | 2-1 | `seeds/convert-amount.ts` |
| 10 | Operator creation is not atomic across `signUpEmail` and role promotion; two concurrent boots could race. | 2-1 | `seeds/seed-operator.ts` |
| 11 | Seed report counters can misattribute on an interrupted partial re-run (cosmetic). | 2-1 | `seeds/seed-transactions.ts` |
| 12 | `parseSeedDate` accepts impossible calendar days (`2025-02-30`); Postgres rejects them at insert. | 6-3 (retro 6) | `seeds/` |
| 13 | No binding between preview and execute: if the dataset changes in between, the "Import N transactions" count and the disable-gate are stale. Needs a server-side preview token. | 5-2 | `transactions/import/.../hooks/use-import-flow.ts` + API |

## Items — import page UI (advisory findings of the 5-2 review, retro 5)
| # | Item |
|---|---|
| 14 | Drag-over state flickers when the pointer moves over child elements. |
| 15 | Size copy mixes MiB and MB. |
| 16 | Result panel uses future-tense, near-duplicate copy. |
| 17 | The file input is hidden with `display: none` (accessibility). |
| 18 | No window-level drop guard: dropping a file outside the zone navigates the browser to it. |
| 19 | `preventDefault` still runs while the zone is disabled. |
| 20 | Possible React key collisions in the row-error / near-duplicate lists. |
| 21 | `getFileExtension` edge cases (no extension, dotfiles, upper case). |
| 22 | The in-flight guard still allows a fast second click. |
| 23 | Untested branches listed in the 5-2 review. |

The 5-2 story file (`docs/history/bmad/implementation-artifacts/5-2-standalone-import-page.md`) has the detail for items 14–23.

## Acceptance criteria
- Items 1 and 2 have an explicit decision recorded here before any code.
- Every item is either fixed with a test, or closed with a one-line reason in this card.
- A contract change regenerates the client and passes the drift gate.
