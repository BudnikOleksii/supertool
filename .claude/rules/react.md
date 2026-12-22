---
paths:
  - apps/**/*.tsx
  - packages/**/*.tsx
---

# React Conventions

Mostly what lint does not check; where a rule exists, the line names it. Data fetching, server actions and routing for the Next.js app are in `apps/money-tracker/AGENTS.md`; file naming is in the root `AGENTS.md` → Conventions.

## Components

- Type every component as `FC<Props>` (`export const Button: FC<ButtonProps> = ({ ... }) => ...`); use `PropsWithChildren` for children. `code-conventions/component-fc-type` (`pnpm lint:arch`) rejects a typed props parameter; a generic polymorphic component (`<T extends ElementType>`) is exempt, because `FC` cannot be generic.
- Before building a component, find the closest existing one in `packages/shared/ui`, `packages/shell` or the app and follow its structure, typing and styling.
- Use all simple UI components (Typography, Button, Input, etc.) from `@supertool/ui` (`packages/shared/ui`).
- Use the `cn` utility from `packages/shared/ui/src/lib/utils.ts` for conditional class composition instead of ternary operators or string concatenation.
- Favor React Server Components; add `'use client'` only where interactivity needs it.
- Optimize for Web Vitals (LCP, CLS, INP).

## Props

- Prefix callback props with `on` (e.g., `onSubmit`, `onClick`) and handler functions with `handle` (e.g., `handleSubmit`). Not linted: `react/jsx-handler-names` would also flag forwarding a callback prop (`onClick={onClose}`).
- Always use curly braces for handler bodies, no implicit returns.

## Component Structure

One flat directory per component (T-90). A hook, helper or child component used only by this component sits next to it as a file; there are no `components/`, `hooks/`, `types/`, `utils/`, `helpers/` or `constants/` directories (`slice-boundaries/slice-segments`, T-72). A helper shared by several design-system components goes to `packages/shared/ui/src/lib/`.

```text
my-component/
├── MyComponent.tsx            # component file exporting `MyComponent`
├── MyComponent.module.scss
├── MyComponent.test.tsx
├── use-my-component-search.ts # hook used only by this component (optional)
└── get-my-component-target.ts # helper used only by this component (optional)
```
