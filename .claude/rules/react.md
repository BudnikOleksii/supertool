---
paths:
  - apps/**/*.tsx
  - packages/**/*.tsx
---

# React Conventions

Only what oxlint does not check. Data fetching, server actions and routing for the Next.js app are in `apps/money-tracker/AGENTS.md`; file naming is in the root `AGENTS.md` → Conventions.

## Components

- Type every component as `FC<Props>`: `export const Button: FC<ButtonProps> = ({ ... }) => ...` — never bare `(props: ButtonProps)` parameter typing. Use `PropsWithChildren` for components accepting children. No lint rule checks this, so check it by hand when you write or review a component.
- Before building a component, find the closest existing one in `packages/ui`, `packages/shell` or the app and follow its structure, typing and styling.
- Use all simple UI components (Typography, Button, Input, etc.) from `packages/ui`.
- Use the `cn` utility from `packages/ui/src/lib/utils.ts` for conditional class composition instead of ternary operators or string concatenation.
- Favor React Server Components; add `'use client'` only where interactivity needs it.
- Optimize for Web Vitals (LCP, CLS, INP).

## Props

- Prefix callback props with `on` (e.g., `onSubmit`, `onClick`).
- Prefix handler functions with `handle` (e.g., `handleSubmit`, `handleClick`).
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
