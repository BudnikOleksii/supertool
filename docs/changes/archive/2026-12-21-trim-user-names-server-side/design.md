# Design

## 1. Trimming lives in the DTO

`update-user.dto.ts` gets the same `trimValue` function and `@Transform(trimValue)` decorator as `apps/api/src/modules/transaction-categories/dtos/create-category.dto.ts`, on `firstName` and on `lastName`. The global `ValidationPipe` runs with `transform: true` (`apps/api/src/app/configure-app-routing.ts`), so the transform runs before the validators: a whitespace-only `firstName` becomes `''` and the existing `@MinLength(NAME_MIN_LENGTH)` rejects it with the existing `VALIDATION_ERROR` envelope. `@IsOptional()` skips only `undefined` and `null`, so `''` is still validated.

`trimValue` is declared locally in the DTO file, as the two category DTOs do. Extracting a shared helper would edit files outside the scope of the story; it is not done here.

The `@ApiPropertyOptional` options and the TypeScript types of the two properties do not change, so the OpenAPI document and the generated client do not change.

## 2. `''` becomes `NULL` in the service, not in the DTO

The DTO keeps `lastName?: string`: a transform that returned `null` would make the class disagree with its own OpenAPI schema (`type: String`, not nullable). "No last name is stored as `NULL`" is a storage rule, so it sits in `UsersService.buildUpdatePatch`:

- `lastName` left out (`undefined`): not written; the stored last name is used to compose `name` (as today).
- `lastName` present and `''` after the DTO trim: the patch carries `lastName: null`, and `name` is composed from the effective first name alone.
- otherwise: the trimmed value is written and composed.

The early return for a patch without name fields stays as it is.

Consequence: `UserUpdatePatch` in `users.repository.ts` must allow `lastName: null`, so its declaration changes to something like `extends Omit<UpdateUserDto, 'lastName'>` with `lastName?: string | null`. This is a type-only edit of the repository file; `buildUserUpdateValues` already writes any value that is not `undefined`, and the column is nullable. The issue names the DTO and the service as the files in scope; this one type line is the unavoidable third.

## 3. The service does not trim again

The service trusts the DTO: it is reached only through the controller and the validation pipe. The service unit tests therefore pass already-trimmed values, and the DTO spec plus the integration spec prove the trim. `composeFullName` (`packages/shared`) is not changed.

## Found, not fixed

Today an explicit `{"lastName": null}` (or `firstName: null`) passes `@IsOptional()`, is written to the column as `NULL`, and `name` is composed from the old stored value, so the three columns disagree. The contract does not allow `null`, the frontend never sends it, and the story does not cover it. After this change the `lastName` case happens to become consistent (`null` is not `undefined`, so it follows the "cleared" branch); the `firstName` case stays as it is. The reviewer should not expect tests for either.
