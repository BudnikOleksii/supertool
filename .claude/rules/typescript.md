---
paths:
  - 'apps/**/*.{ts,tsx}'
  - 'packages/**/*.{ts,tsx}'
---

# TypeScript rules

Only what oxlint does not check.

- Do not use enums — use objects with `as const` assertion and derive the value union via the `ObjectValuesUnion<T>` generic (`packages/shared/src/types/object-values-union.ts`). Example: `export type ErrorCode = ObjectValuesUnion<typeof ErrorCode>`.
- No type assertions (`as`) in production code — narrow with type guards (`checkIs*` predicates) instead; `as const` is the only sanctioned form. `as unknown as X` is acceptable solely for partial test doubles in specs.
- A value set must have ONE source of truth — never re-list its members; derive unions and lists from the single declaration. The DB-backed (`pgEnum`) case is described in `.claude/rules/nestjs-apis.md`.
