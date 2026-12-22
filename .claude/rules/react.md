---
paths:
  - apps/**/*.tsx
  - packages/**/*.tsx
---

# React Conventions

Mostly what lint does not check; where a rule exists, the line names it. Data fetching, server actions and routing for the Next.js app are in `apps/money-tracker/AGENTS.md`; file naming is in the root `AGENTS.md` → Conventions.

## Components

- Type every component as `FC<Props>` (`export const Button: FC<ButtonProps> = ({ ... }) => ...`); use `PropsWithChildren` for children. `code-conventions/component-fc-type` (`pnpm lint:arch`) rejects a typed props parameter; a generic polymorphic component (`<T extends ElementType>`) is exempt, because `FC` cannot be generic.
- Before building a component, find the closest existing one in `packages/ui`, `packages/shell` or the app and follow its structure, typing and styling.
- Use all simple UI components (Typography, Button, Input, etc.) from `packages/ui`.
- Use the `cn` utility from `packages/ui/src/lib/utils.ts` for conditional class composition instead of ternary operators or string concatenation.
- Favor React Server Components; add `'use client'` only where interactivity needs it.
- Optimize for Web Vitals (LCP, CLS, INP).

## Props

- Prefix callback props with `on` (e.g., `onSubmit`, `onClick`) and handler functions with `handle` (e.g., `handleSubmit`). Not linted: `react/jsx-handler-names` would also flag forwarding a callback prop (`onClick={onClose}`).
- Always use curly braces for handler bodies, no implicit returns.

## Component Structure

```text
my-component/
├── MyComponent.tsx       # component file exporting `MyComponent`
├── types.ts              # Shared types (optional)
├── constants.ts          # Component constants (optional)
├── hooks/                # Component-specific hooks (optional)
└── components/           # Child components (optional)
```
