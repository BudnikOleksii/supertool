# Design

## 1. `firstName`: `@ValidateIf` instead of `@IsOptional`

`@IsOptional()` skips the other validators for `undefined` and for `null`. On `firstName` it is replaced by class-validator's `@ValidateIf((_dto, value) => value !== undefined)`, which skips them only when the field is left out. `null` then fails the existing `@IsString()`, and the global pipe and filter produce the existing 400 envelope. `trimValue` already passes `null` through.

Rejected alternatives:

- Mapping `null` to `''` in the transform: `@MinLength` would reject it, but the DTO would hide what the client sent.
- Throwing from the service: input validation belongs to the DTO.

The documented contract of `firstName` does not change (optional, not nullable).

## 2. The drift spec must understand the new decorator

`apps/api/src/shared/dtos/dto-openapi-drift.spec.ts` recognises an optional property only by the validator name `isOptional`. With section 1 alone it fails: `UpdateUserDto.firstName` is documented as optional but has no `@IsOptional`.

The check is extended, not relaxed. A property also counts as optional when it has a conditional validator (`ValidationTypes.CONDITIONAL_VALIDATION`, exported by class-validator) whose condition returns `false` for `undefined`. A `@ValidateIf` that still validates `undefined` does not count. No property is exempted by name, and the existing fixtures and their expected messages stay unchanged.

The issue does not list this file under "In". It is the unavoidable extra file of section 1, with the matching sentence in `apps/api/AGENTS.md`.

## 3. `lastName`: documented as nullable

`lastName` keeps `@IsOptional()`, gets `nullable: true` in `@ApiPropertyOptional`, and its type becomes `string | null`, like `UpdateCategoryDto.parentId`. The issue allows this minimal contract change; without it the client type would forbid a value the spec promises to accept.

The generated `UpdateUserDto.lastName` becomes `string | null`. That widens a request type, so no caller has to change: drift class `additive-only`.

`UsersService` and `UsersRepository` need no change: `buildUpdatePatch` treats every `lastName` other than `undefined` as sent, and `UserUpdatePatch.lastName` already allows `null`.

## 4. Which tests can fail on `main`

The issue asks for a test that fails on `main` for each behaviour. That is possible only where `main` is wrong:

| Behaviour | Fails on `main` | Passes on `main`, kept as a regression guard |
|---|---|---|
| 1. `firstName: null` rejected | DTO test and HTTP case | |
| 2. `lastName: null` clears | DTO metadata test (`nullable`) | service test and HTTP case |
| 3. A field left out keeps its value | none: `main` is already correct | existing DTO, service and HTTP tests; they catch a wrong `@ValidateIf` condition |

Do not contrive a failure for the right-hand column. The PR body states this split.
