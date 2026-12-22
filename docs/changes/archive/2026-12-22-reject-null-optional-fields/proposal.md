# Reject null for locale, onboardingCompleted, defaultCurrency and a category name

## What and why

`@IsOptional()` skips the other validators for `null` as well as for a field that is left out. So a profile update accepts `null` for `locale`, `onboardingCompleted` and `defaultCurrency`, and a category update accepts `name: null`. These four fields now reject `null` with the existing 400 `VALIDATION_ERROR`, with the same `@ValidateIf` condition that #133 put on `firstName`.

This is a behaviour change of the API. The deltas are in [`specs/settings/spec.md`](specs/settings/spec.md) and [`specs/categories/spec.md`](specs/categories/spec.md). The living spec `docs/specs/categories/spec.md` does not exist yet: archiving this change creates it with only the requirements of this story.

`onboardingCompleted` is specified under `settings`, with the other fields of `PATCH /api/v1/users/me`: the rule belongs to that request, not to the onboarding screens.

## Source

- Story: [issue #145](https://github.com/BudnikOleksii/supertool/issues/145). The behaviours, the scope and the acceptance criteria are there.
- Origin: items 14, 15 and 16 of [`DEBT-04`](../../../modernization/tasks/DEBT-04-api-robustness-tests.md), and its open question about `defaultCurrency: null`, which the owner answered on 2026-12-22.

## Out of scope

- The `default_currency` column and the responses, where `defaultCurrency` stays nullable.
- `lastName: null` and `parentId: null`, which stay valid.
- The frontend, `packages/shared/src/generated/**` and `apps/api/src/auth/**`. The contract already documents the four fields as optional and not nullable, so the drift class is `no-op`.

## Story candidates

- Three more optional body fields accept a `null` that the contract does not document: `note` of a transaction (`apps/api/src/modules/transactions/dtos/create-transaction.dto.ts:44` and `update-transaction.dto.ts:44`), `parentId` on category create (`apps/api/src/modules/transaction-categories/dtos/create-category.dto.ts:29`) and `reassignTransactionsToCategoryId` on category delete (`apps/api/src/modules/transaction-categories/dtos/delete-category.dto.ts:6`). From reading the services, the first two treat `null` as "not sent", and the third looks up a category with the id `null` and should answer 422 "Reassignment target category not found". It matters only for consistency of the contract: no 500 and no lost data was found.
