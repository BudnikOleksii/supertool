# Tasks

Story: #315

Every step is test-first: write the test, see it fail for the stated reason, then make it pass. A test marked "guard" passes on `main`; do not contrive a failure for it, and name it as a guard in the PR body.

Files that change:

- `apps/api/src/shared/validators/is-nul-free.decorator.ts` and its spec (new), `validator-messages.spec.ts`
- `apps/api/src/shared/pipes/nul-free.pipe.ts` and its spec (new)
- `apps/api/src/shared/dtos/dto-nul-character.spec.ts` (new), `dto-openapi-drift.spec.ts`, `apps/api/test/helpers/load-dto-classes.ts` (new)
- the DTOs `create-transaction`, `update-transaction`, `bulk-delete-transactions`, `transaction-filter-query`, `find-transactions-query`, `create-category`, `update-category`, `delete-category`, `update-user`
- `transactions.controller.ts`, `transaction-categories.controller.ts`, `apps/api/src/app/openapi.spec.ts`
- `apps/api/test/integration/nul-character.integration.spec.ts` (new)
- `packages/shared/core/src/api-contract/types.gen.ts` (generated, never by hand)
- `apps/api/AGENTS.md`; at archive time `docs/specs/{transactions,categories,settings}/spec.md` and this folder

## Decisions

- **One rule, two users.** `is-nul-free.decorator.ts` exports the check (`checkIsNulFree`), the message builder and the decorator `IsNulFree`. The DTO fields use the decorator, the `:id` parameters use a pipe that calls the same check and the same message builder. The message is `<field> must not contain the character U+0000`.
- **A decorator on each field, not a global pipe.** It keeps the constraints of a DTO in the DTO and gives the usual list in `details.messages`. A global pipe would also change endpoints outside the story. The test of section 2 catches a forgotten field.
- **A value that is not a string passes the rule.** `IsString` already reports it, and no answer of today gets a second message.
- **Declared parameters only.** `ValidationPipe` drops an unknown query parameter or body field (`whitelist: true`) before a service sees it, so it is ignored as before, with or without U+0000. The category endpoints declare no query parameter; the rule reaches a future one through the test of section 2.
- **Fields with a closed set of values** (`IsIn`, `IsCalendarDate`, `IsInt`, `IsBoolean`) already answer 400 and name the field. They do not get the decorator.

## Proof of every behaviour

`nul` is `apps/api/test/integration/nul-character.integration.spec.ts`.

| Behaviour | Proof |
|---|---|
| B1 | `nul`, step 3.1, and `is-nul-free.decorator.spec.ts`; a new field without the rule: `dto-nul-character.spec.ts` |
| B2 | `nul`, steps 3.1 and 4.2: the stored rows are read after each rejected write |
| B3 | `nul`, step 3.3, guard; `is-nul-free.decorator.spec.ts` |
| B4 | `nul`, step 3.2 |
| B5 | `nul`, step 4.2, and `nul-free.pipe.spec.ts` |
| B6 | `nul`, step 4.3, guard |

## 1. The rule

- [x] 1.1 `is-nul-free.decorator.spec.ts`, built like `is-calendar-date.decorator.spec.ts`. Rejects U+0000 at the start, in the middle and at the end of a string, with exactly the message above; with `{ each: true }` rejects a list with one such element and names the list; prefers a message that the DTO passes. Accepts an empty string, a tab, line breaks, U+0001, U+007F, the six typed characters `\u0000`, and a value that is not a string (`undefined`, `null`, a number).
- [x] 1.2 Write the decorator with `registerDecorator`, the name `isNulFree` and a `defaultMessage`. Write the character as an escape in the source, never as a raw byte.
- [x] 1.3 Add the fixture of `IsNulFree` to `validator-messages.spec.ts` (it fails without it).

## 2. A field without the rule is noticed

- [x] 2.1 Move `loadDtoClassList` of `dto-openapi-drift.spec.ts` to `apps/api/test/helpers/load-dto-classes.ts`, and use it in both specs. The drift spec stays green.
- [x] 2.2 `dto-nul-character.spec.ts` reads the class-validator metadata of every DTO class and returns `<Dto>.<field>` for each validated field that has neither `isNulFree` nor one of `isIn`, `isCalendarDate`, `isInt`, `isBoolean`. For a field with `isArray` such a validator counts only when it has `each`. The list of accepted validators is closed, so a new kind of field fails until somebody decides. A field without any validator is dropped by `whitelist` and needs no rule.
- [x] 2.3 Test the check on fixture classes: it names a string field without the rule, one with only `MaxLength` or `Matches`, and a list whose rule has no `each`; it does not name a field with the rule, a list with `each`, an `IsIn`, a date, a number and a boolean field.
- [x] 2.4 Test the check on all DTOs of `src`: the result is an empty list. Before section 3 it names exactly `amount`, `categoryId` and `note` of `CreateTransactionDto` and `UpdateTransactionDto`, `idList` of `BulkDeleteTransactionsDto`, `categoryId` of `TransactionFilterQueryDto`, `FindTransactionsQueryDto` and `ExportTransactionsQueryDto`, `search` of `FindTransactionsQueryDto`, `name` and `parentId` of `CreateCategoryDto` and `UpdateCategoryDto`, both fields of `DeleteCategoryDto`, and `firstName` and `lastName` of `UpdateUserDto`. Explain any other name. Keep the output for the PR body.

## 3. Bodies and queries

`nul-character.integration.spec.ts` is built like `transactions-note.integration.spec.ts` (one container, real `AppModule`, one user per test). A rejected request answers 400 with `ErrorCode.ValidationError`, and `details.messages` holds the message of the field.

- [x] 3.1 Bodies (B1, B2). Each fails on `main` with 500. After each, the stored data is as before:
  - `POST` and `PATCH` of a transaction with U+0000 in `note`, and in `categoryId`;
  - `POST /transactions/bulk-delete` with the id of a stored transaction and an id with U+0000: the stored transaction stays;
  - `POST` and `PATCH` of a category with U+0000 in `name`, and in `parentId`;
  - `DELETE` of a category that has a transaction and a subcategory, with U+0000 in `reassignTransactionsToCategoryId`, and in `reassignChildrenToParentId` (the other target is valid);
  - `PATCH /users/me` with U+0000 in `firstName`, and in `lastName`, next to a valid change of another field.
- [x] 3.2 Queries (B4), `%00` in the URL: `search` and `categoryId` of `GET /transactions`, `categoryId` of `GET /transactions/export`. Each fails on `main` with 500. Guards: `dateFrom`, `type` and `page` with `%00` answer 400 and name the parameter.
- [x] 3.3 Guards (B3): a note with a tab, line breaks, U+0001 and U+007F is stored and returned unchanged; so are a category name and a first name with U+0001 inside; an unknown query parameter with `%00` is ignored and the list answers 200.
- [x] 3.4 Put `@IsNulFree()` on the fields that 2.4 names, `{ each: true }` on `idList`. 2.4, 3.1 and 3.2 pass.

## 4. The `:id` parameters

- [x] 4.1 `nul-free.pipe.spec.ts`: a value with U+0000 throws a `BadRequestException` with `ErrorCode.ValidationError` and the message list `['id must not contain the character U+0000']`, where `id` comes from `ArgumentMetadata.data`; another value is returned unchanged. Then write the pipe.
- [x] 4.2 In `nul` (B5, B2): `GET`, `PATCH` and `DELETE /transactions/a%00b`, `PATCH` and `DELETE /transaction-categories/a%00b`, each write with a valid body, answer 400 `VALIDATION_ERROR` with that message, and the stored rows are unchanged. All five fail on `main` with 500.
- [x] 4.3 Guards (B6), in the same file: the same five requests with an unknown id without U+0000 answer 404 `NOT_FOUND`; `GET /transactions?search=…` answers 200 with the matching transaction.
- [x] 4.4 Use the pipe in the five `@Param('id')` of the two controllers.

## 5. The contract

- [x] 5.1 `openapi.spec.ts`: add `GET` and `DELETE /api/v1/transactions/{id}` to the table "lists 400 with the error body". Both fail on `main`; the other three `:id` endpoints already list it.
- [x] 5.2 Add `@ApiBadRequestResponse({ type: ErrorResponseDto })` to `findOne` and `remove` of `transactions.controller.ts`.
- [x] 5.3 `pnpm generate:client` (without a `.env`: `pnpm gates build --filter=@supertool/api`, then `pnpm --filter @supertool/adapter-backend-api generate:client`). Expected diff: `400: ErrorResponseDto;` in `TransactionsFindOneErrors` and `TransactionsRemoveErrors` of `types.gen.ts`, nothing else.

## 6. Docs, archive and gates

- [x] 6.1 `apps/api/AGENTS.md`: `pipes` in the list of `src/shared`; a free-text field of an input DTO has `@IsNulFree()` and `dto-nul-character.spec.ts` fails without it; an `:id` parameter uses the pipe, and its endpoint lists 400 (no test notices a new one).
- [x] 6.2 Apply the deltas to the three living specs and move this folder to `docs/changes/archive/<YYYY-MM-DD>-nul-character-answers-400/`.
- [x] 6.3 `pnpm turbo run test --filter=@supertool/api --force`
- [x] 6.4 `pnpm gates` is green on the last commit of the branch.
- [ ] 6.5 PR body: the tests that failed on `main`, the guards by name, the output of 2.4, and `Knowledge delta:` with `apps/api/AGENTS.md`.
