---
paths:
  - 'apps/**/*.{ts,tsx}'
  - 'packages/**/*.{ts,tsx}'
---

# JavaScript/TypeScript Conventions

Only what oxlint does not check. File naming is in the root `CLAUDE.md` → Conventions.

## General

- Never re-export variables, types or functions, and do not create barrel files — import from the defining file.
- Do NOT leave comments. Write self-documenting code with clear variable and function names — if a block needs explaining, extract it into a well-named function instead.
- Follow-up work belongs in modernization cards (`docs/modernization/tasks/`) or GitHub issues, never in TODO comments.

## Variables

- Use named exports. Default exports only where a framework or tool requires one (Next.js `page.tsx`/`layout.tsx`/`proxy.ts`, next-intl `request.ts`, Storybook meta and `preview.ts`, `*.config.ts`).
- Array variables MUST include `list` suffix (not plural form). Example `userList`
- Named constants must be in `UPPER_SNAKE_CASE`
- Place constants at top of file or in `constants.ts` for component-specific constants
- Shared constants go in `packages/shared/src/constants` or common parent directory

## Functions

- Use arrow functions
- Use these prefixes consistently:

| Prefix      | Use Case                                 | Example                                |
| ----------- | ---------------------------------------- | -------------------------------------- |
| `get`       | Retrieve data from objects, calculations | `getConfig`, `getCorrelationId`        |
| `fetch`     | External API calls, async data retrieval | `fetchFileAsBlob`, `fetchDocumentList` |
| `check`     | Boolean returns, validation, typeguards  | `checkIsObject`, `checkIsValid`        |
| `format`    | Transform data appearance                | `formatCardNumber`, `formatDate`       |
| `convert`   | Type/structure conversion                | `convertDateToTimestamp`               |
| `prepare`   | Assemble data structures                 | `prepareProductJsonLd`                 |
| `parse`     | Extract structured data from raw input   | `parseDashboardSearchParams`           |
| `normalize` | Coerce values to a consistent type       | `normalizeParam`                       |
