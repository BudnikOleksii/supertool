# The API stores a monthly limit of an expense category

## What

A main expense category can have one monthly limit: an amount and the currency it was set in. This story lets a client of the API set, change, remove and read it, and keeps the limit right when the category moves or is deleted. Nothing changes on a screen yet.

## Behaviour

1. Every answer that returns a category says its monthly limit as an amount and a currency, or `null` without a limit. The amount is a string with two decimals. Every category that exists today has `null`.
2. When a client creates or updates a main expense category with a limit, the limit is stored and returned. A category has at most one limit, and a new one replaces the old one.
3. When an update does not contain the limit, the stored amount and currency stay, also when the default currency of the user has changed since. When it contains `null`, the limit is removed. A new category without a limit is created by leaving the limit out: `null` in a create request is refused with 400 and `VALIDATION_ERROR`, as a `null` parent is.
4. An amount that is not a string, is not more than zero, has more than two decimals or is above 999,999,999,999.99 is refused with 400 and `VALIDATION_ERROR`. So is a limit without an amount or a currency, and one whose currency is not a code that the API knows.
5. A limit is accepted only in the default currency that the user has at that moment. Any other known currency, and every limit of a user without a default currency, is refused with 422 and `UNPROCESSABLE_ENTITY`, with a reason in `details.reason` that a client can tell from the other refusals of a category.
6. A limit for an income category, or for a category that would have a parent after the request, is refused with 422 and `UNPROCESSABLE_ENTITY`. The state after the request decides, not the one before it: a subcategory that one update moves to the top level (`parentId: null`) and gives a limit is accepted, and one that gets a limit without that move is refused. A refused request changes nothing in the category.
7. When an update moves a category with a limit under a parent, the limit is removed in the same step. It does not come back when the category returns to the top level.
8. When a category is deleted, its limit is gone. The limits of the categories that take its transactions or subcategories do not change.
9. When the default currency of the user changes, no stored limit changes.

## Acceptance criteria

1. Each behaviour has a test. Behaviours 2, 3 and 5 to 9 are tested against a real database.
2. A test stores 999999999999.99 and reads back the same string.
3. A test sets 5000 UAH, changes the default currency to USD, renames the category, and reads 5000.00 UAH.
4. A test sends `parentId: null` and a limit of 5000 UAH in one update of a subcategory, and reads a main category with 5000.00 UAH. The same limit without `parentId`, and a limit together with a new parent for a main category, are refused with 422 and change nothing.
5. The database itself refuses a limit that is not more than zero, a limit without a currency, and a limit on an income category or on a subcategory.
6. After two requests at the same moment, one that sets a limit and one that moves the category under a parent, no subcategory has a limit, and neither request ends with a 500.
7. The migration runs on a database with categories and leaves them without a limit.
8. The generated client is up to date (`pnpm generate:client`).
9. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- The field in the form: story `02-limit-in-the-category-form`.
- What is left of the limit: story `03-left-in-the-view-by-category`.
- A history of limits, and limits in the files of the export and the import: not planned.

## Notes

- Capability: `docs/specs/categories/spec.md`.
- No risky path of `afk.config.json` is touched.
- Why the request names the currency: a form that was opened before the default currency changed would otherwise save 5000 UAH as 5000 USD.
- `POSITIVE_AMOUNT_PATTERN` in `packages/shared/config/src/api-limits/transaction-validation.ts` already describes the amount. Store it as `numeric(14,2)`, as the amount of a transaction.
- `CURRENCY_CODE_LIST` holds the known currency codes; the DTOs of a transaction already check against it.
- `UsersService.findDefaultCurrency` reads the default currency.
- The category form sends `parentId` with every update, `null` for a main category. Only a parent that is not `null` removes the limit.
- The category service clears the analytics cache of the user after every change. Keep that for a change of the limit.
