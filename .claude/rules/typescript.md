---
paths:
  - 'apps/**/*.{ts,tsx}'
  - 'packages/**/*.{ts,tsx}'
---

# TypeScript rules

Mostly what lint does not check; where a rule exists, the line names it.

- Instead of an enum (rejected by `code-conventions/no-enum`), use an object with `as const` and derive the union with `ObjectValuesUnion<T>` (`packages/shared/core/src/primitives/utility-types/object-values-union.ts`): `export type ErrorCode = ObjectValuesUnion<typeof ErrorCode>`.
- Instead of a type assertion (rejected outside tests; `as const` is allowed), narrow with a type guard (`checkIs*` predicate). In tests, `as unknown as X` is for partial test doubles only.
- A value set must have ONE source of truth — never re-list its members; derive unions and lists from the single declaration. The DB-backed (`pgEnum`) case is described in `apps/api/AGENTS.md`.
