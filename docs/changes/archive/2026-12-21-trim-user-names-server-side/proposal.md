# Trim user names server-side; store an empty last name as NULL

## What and why

`PATCH /api/v1/users/me` stores `firstName` and `lastName` exactly as sent, so a direct request can store padded names, a blank first name and a `''` last name, while sign-up and the migration backfill store `NULL` for "no last name". This change trims both fields before validation and stores a last name that is empty after trimming as `NULL`, so the stored names and the composed `name` look the same whichever path wrote them.

This is a behaviour change of the API. The delta is in [`specs/settings/spec.md`](specs/settings/spec.md) (capability `settings`, T-56). The living spec `docs/specs/settings/spec.md` does not exist yet: archiving this change creates it with only the requirements of this story.

## Source

- Story: [issue #111](https://github.com/BudnikOleksii/supertool/issues/111). Scope, the four behaviours and the acceptance criteria are there and are not restated here.
- Origin: item 3 of [`DEBT-04`](../../../modernization/tasks/DEBT-04-api-robustness-tests.md) (verdict "do").
- Pilot story 3 in [`docs/modernization/workstreams/ws4-sdd.md`](../../../modernization/workstreams/ws4-sdd.md), "Pilot backlog".

## Out of scope

- `apps/api/src/auth/**`: sign-up through better-auth is a risky path and already stores `NULL`.
- The frontend forms and `apps/money-tracker/**`: they already trim.
- Migration `0007` and existing rows: no data fix (DEBT-04 item 6 is closed).
- The OpenAPI contract: no property or constraint changes; the generated client stays byte-identical (drift class `no-op`).
- Whitespace inside a name (`"Ann  Marie"`): only the surrounding whitespace of each field is removed.
- An explicit JSON `null` for `firstName` or `lastName`: the contract does not allow it and this story neither specifies nor tests it (see `design.md`, "Found, not fixed").
