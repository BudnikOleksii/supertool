# Tasks

Story: #519

## Proof of each behaviour

- `limit` is the new `apps/api/test/integration/category-monthly-limit.integration.spec.ts`, over HTTP against a real Postgres.
- `migration` is the new `apps/api/test/integration/category-monthly-limit-migration.integration.spec.ts`, against a real Postgres.
- `dto` is the new `apps/api/src/modules/transaction-categories/dtos/monthly-limit.dto.spec.ts`.
- `service` is the existing `apps/api/src/modules/transaction-categories/transaction-categories.service.spec.ts`.

| Item | Proof |
|---|---|
| B1 | `limit`: create, update and list answer with `monthlyLimit` as `{ amount, currency }` with two decimals, or `null`; `migration`: an old category has none |
| B2 | `limit`: a limit is set on create and on update, and a second one replaces the first |
| B3 | `limit`: a limit left out stays, also after a change of the default currency; `null` removes it; `null` in a create request is refused and creates nothing |
| B4 | `dto`: every wrong amount, currency and shape for both requests; `limit`: one wrong amount answers 400 `VALIDATION_ERROR` and changes nothing |
| B5 | `limit`: another known currency, and a user without a default currency, each on create and on update, answer 422 with the reason |
| B6 | `limit`: income, a subcategory, a new parent in the same request, and `parentId: null` in the same request; each refusal compares the category before and after |
| B7 | `limit`: a move under a parent removes the limit, and a move back does not return it |
| B8 | `limit`: a delete that moves transactions and subcategories to categories with and without a limit leaves their limits as they were |
| B9 | `limit`: the limit before and after a change of the default currency |
| A2 | `limit`: 999999999999.99 is read back as the same string |
| A3, A4 | `limit`: the two sequences as the story writes them |
| A5 | `limit`: direct SQL for each refused row (amount 0, negative amount, amount without currency, currency without amount, income, subcategory) fails with the SQL state `23514` and the name of its constraint |
| A6 | `limit`: both orders of the two requests, see step 7 |
| A7 | `migration` |
| A8 | CI job `client-drift` |
| A9 | `pnpm gates`; the jobs of the pull request |
| Note about the analytics cache | `service`: an update with only a limit clears the cache of the user |

## Decisions

- **One field, `monthlyLimit: { amount, currency } | null`**, in both requests and in the answer, with one DTO, `MonthlyLimitDto`. This is the form of `RecipeYieldDto`. An amount can then never be sent without its currency.
- **Two columns on `transaction_categories`**, `monthly_limit_amount numeric(14,2)` and `monthly_limit_currency text`, and no table of its own: there is one limit for a category, it has no history, and a delete takes it along without code. The database can also compare it with `type` and `parent_id` in a check, which it could not do across two tables.
- **The update locks the category first** (`FOR NO KEY UPDATE`, as `lockPerson` does). Today it reads the row without a lock. A limit that was accepted for a main category could then be written after another request has moved the category, and the check of the database would answer with a 500. With the lock the second request sees the result of the first. The lock lets the background job insert its transactions, because a foreign key takes only `KEY SHARE`.
- **The default currency is read before the database transaction starts**, and only when the request holds a limit that is not `null`. Inside the transaction `UsersService` would take a second connection of the pool while the first one is held. The comparison happens inside, after the category and its parent were found, so an unknown category is still a 404.
- **Order of the refusals**: the existing checks of the category and its parent, then "this category cannot have a limit" (B6), then the currency (B5).
- **Only the currency refusals get a `details.reason`**: `CATEGORY_MONTHLY_LIMIT_REFUSAL_REASON.currencyNotDefault` = `LIMIT_CURRENCY_NOT_DEFAULT`, next to `CATEGORY_DELETE_REFUSAL_REASON` in `packages/shared/config/src/api-limits/category.ts`. It covers both cases of B5. The refusals of B6 have no reason, like the other refusals of a create or an update.
- `monthlyLimit: null` in an update is accepted for every category, also for one that cannot have a limit: there is nothing to refuse. This includes a move under a parent.

## Implementation

Each step starts with its failing test.

- [ ] 1. Migration. In `apps/api/src/database/schemas/transaction-categories.ts` add the two nullable columns and three checks: the amount is more than zero; `(monthly_limit_amount is null) = (monthly_limit_currency is null)`; `monthly_limit_amount is null or (type = 'expense' and parent_id is null)`. Run `pnpm --filter @supertool/api db:generate` and commit the migration. Tests: `migration` (with `runMigrationsBefore`, categories of both types and levels inserted with plain SQL, all other columns unchanged) and A5.
- [ ] 2. The reason in `packages/shared/config/src/api-limits/category.ts`.
- [ ] 3. `MonthlyLimitDto` in `dtos/monthly-limit.dto.ts`: `amount` with `@IsString`, `@Matches(POSITIVE_AMOUNT_PATTERN)` and `@IsNulFree`; `currency` with `@IsIn(CURRENCY_CODE_LIST)` and the `enumName` `currencyCode`. Add the optional `monthlyLimit` to `CreateCategoryDto` (skips only `undefined`, so `null` is refused) and to `UpdateCategoryDto` (skips `undefined` and `null`), both with `@Type`, `@IsObject` and `@ValidateNested`. `@IsObject` is needed: without it a list passes as a nested value. `dto` tests through a `ValidationPipe` with the options of `configure-app-routing.ts`: a number, `"0"`, `"0.00"`, `"-1"`, `"1.234"`, `"1000000000000"`, `""`, `"1,5"`, no amount, no currency, `null` in each, an unknown and a lower-case currency, a text, an empty list and a list with a valid limit in place of the object.
- [ ] 4. The answer: `monthlyLimit` in `CategoryResponseDto` (required, nullable), in `CATEGORY_RESPONSE_COLUMNS` and in `toResponseDto` of the repository (B1).
- [ ] 5. Create with a limit: `TransactionCategoriesModule` imports `UsersModule`, the service injects `UsersService`, and the repository writes the two columns (B2, B3, B5, B6, A2).
- [ ] 6. Update with a limit: the check "at least one field" counts `monthlyLimit`, also when it is `null`. The state after the request decides (`resolvedParentId`). The repository writes the two columns only when the request holds the limit or the category gets a parent, and the move writes `null` in the same `UPDATE` (B2, B3, B5, B6, B7, A3, A4).
- [ ] 7. The lock: the first read of `update` in the service locks the row through a new method of the repository. Test for A6, once for each order: hold the row in an open transaction (a helper in `apps/api/test/helpers/hold-rows.ts`), send the first request, `waitForBlockedConnections(pool, 1)`, send the second, wait for 2, then release. Expected: a limit and then a move gives 200 and 200; a move and then a limit gives 200 and 422. In both cases the category has the parent and no limit. Without the lock the second order fails with a 500.
- [ ] 8. Tests for B8 and B9. No code is expected: a delete removes the row, and nothing connects a limit with the currency of the user.
- [ ] 9. `service`: the limit alone clears the analytics cache; the existing tests get the new dependency.
- [ ] 10. `pnpm generate:client`. `monthlyLimit` is required in `CategoryResponseDto`, so add `monthlyLimit: null` to the typed categories in the tests, test support and stories of `packages/` and `apps/`; `pnpm type-check` names them. No screen changes and no message is added.
- [ ] 11. Living docs: in `apps/api/AGENTS.md`, section "Database", where the limit is stored, that a move under a parent removes it, and that an update of a category locks it first. If step 7 adds a helper, its row in `docs/ai/knowledge/testing.md`.
- [ ] 12. Archive the change folder (`docs/sdd/spec.md` §9.3).
- [ ] 13. `pnpm gates`.
