# Reject a null first name; treat a null last name like an empty one

## What and why

`PATCH /api/v1/users/me` lets an explicit `firstName: null` past validation and stores it, so `firstName` and the composed `name` disagree. This change rejects it with the existing `VALIDATION_ERROR`. It also makes `lastName: null` an official way to clear the last name: the runtime already behaves that way since #111, but nothing documents or tests it.

This is a behaviour change of the API. The delta is in [`specs/settings/spec.md`](specs/settings/spec.md); the technical decisions are in [`design.md`](design.md).

## Source

- Story: [issue #123](https://github.com/BudnikOleksii/supertool/issues/123).
- Origin: [the design of #111](../archive/2026-12-21-trim-user-names-server-side/design.md), "Found, not fixed".

## Out of scope

- `apps/api/src/auth/**`, the frontend, and existing rows.
- `null` for the other fields of `UpdateUserDto` and for other DTOs (see below).

## Story candidates

- `null` for `locale` and `onboardingCompleted` also passes `@IsOptional()` (`apps/api/src/modules/users/dtos/update-user.dto.ts:29` and `:39`) and reaches `NOT NULL` columns (`apps/api/src/database/schemas/users.ts:14` and `:16`). From reading the code, the client gets a 500 instead of a 400 `VALIDATION_ERROR`.
- `defaultCurrency: null` passes the same way (`apps/api/src/modules/users/dtos/update-user.dto.ts:34`) and clears the stored currency, which the contract does not document. Someone has to decide whether clearing is allowed.
- `name: null` on a category update passes `@IsOptional()` (`apps/api/src/modules/transaction-categories/dtos/update-category.dto.ts:11`) and is silently ignored (`dto.name ?? existing.name`, `transaction-categories.service.ts:113`): the client gets a success for an invalid value.
