---
name: feature-slice
description: 'Decide the shape of a feature slice and scaffold it in packages/features: segments, action factory and its binding, slots, state, message namespace, tests. Use when you add a new user scenario to the frontend, or move an existing one into a slice.'
---

# Feature slice

A slice is one user scenario in `packages/features/src/<slice>`. This skill records its decisions first and then creates only the files the decisions need. To move existing code, read "Moving code between packages" of `docs/ai/knowledge/feature-slices.md` as well.

Read before you start: `packages/features/AGENTS.md` and `docs/architecture/target-architecture.md` §3, §4, §7, §16. Those are the rules; where this file differs, they win.

## 1. Is it a feature?

- A type, a pure rule, a shared read or a UI atom that two slices use → `packages/entities`.
- A component without a domain type → `@supertool/ui`.
- A part of a scenario that exists → that slice.
- Something one user does from start to end → a new slice. Name it after the scenario in kebab-case (`transactions-export`), never after a component or a page.

## 2. Record the decisions

Write them into the plan of the task (for a story `tasks.md` or `design.md` of the change folder, for a card the PR body) before you create a file:

| Decision | How to decide |
|---|---|
| Slice and capability | The capability is a file of `docs/specs/`; a slice belongs to one |
| Segments | `ui → api → model → lib`; only the ones with content. `api`: it calls a port. `model`: a rule, schema, result type or search param without React. `lib`: a helper that two segments share |
| Actions | Name, input, result (`ActionState` for a mutation, an own type in `model/` for data), what it revalidates, where it redirects. Bound in `packages/app-shell/src/server-actions/<slice>.ts`, passed by the page as `<verb>Action` |
| Slots | What it exposes and what it fills. A function slot needs server components all the way from the surface (`docs/ai/knowledge/feature-slices.md`, "Slots") |
| State (T-15) | Server data: props. Filters, period, page: URL. Form: react-hook-form. Open, pending, error: `useState` / `useTransition`. Shared inside the slice: a strict context. A zustand store only when §8 of the architecture document allows it; name the condition |
| Messages | One namespace, the slice name in camelCase, in both locales |
| Tests | One line per segment; every scenario of the spec has a test |
| Debt | What stays outside, and the card or PR that removes it |
| Consumers | The pages that render it and the slots it goes into |

## 3. Pick the reference

| Your slice | Copy the shape of |
|---|---|
| Returns data to the client, or is rendered by the page directly | `packages/features/src/transactions-export/` with `packages/app-shell/src/server-actions/transactions-export.ts` |
| Changes data, revalidates or redirects, or fills a slot of another slice | `packages/features/src/transaction-delete/` with `packages/app-shell/src/server-actions/transaction-delete.ts` |

## 4. Create the files

Take the files you need from [templates.md](templates.md) and replace the placeholders. Skip a template whose segment is not in the decisions; do not create an empty segment or a placeholder file. Order:

1. The namespace: the entry in `packages/shared/config/src/i18n/i18n-namespace.ts`, the file name in `apps/<app>/src/i18n/constants/localization-messages-file-name-by-namespace.ts`, both message files, in every tool app that shows the slice. Then `pnpm turbo run build --filter=@supertool/core --filter=@supertool/config`: tests and types read the built constant.
2. `model/` with its test.
3. `api/` with its test; then the binding with its test.
4. `ui/` with its test and its private directory.
5. The page: it imports the bound action and passes it down.

The tests of the templates are stubs of the smallest useful kind. Extend them to every scenario of the spec, and see each one fail once.

## 5. Register and check

- `packages/features/AGENTS.md`: one line in "Layout". What the slice leaves for later is a row in a DEBT card.
- `docs/specs/<capability>/spec.md`: the requirements and scenarios.
- A package the slice imports for the first time: `packages/features/package.json` with `catalog:`. A library that no segment uses yet: the table of §3 and `slice-boundaries/segment-imports` first.

```bash
pnpm lint:fix
pnpm fmt
pnpm --filter @supertool/features type-check
pnpm --filter @supertool/app-shell type-check
pnpm turbo run test --filter=@supertool/features --filter=@supertool/app-shell --force
pnpm lint:arch
pnpm i18n:parity
```

`lint:arch` must report no change of the counts. A disable comment in `packages/features` is not allowed.

## 6. What no lint rule checks

Read your diff once for these four (§14 of the architecture document leaves them to this skill and to review):

- A business decision lives in `model`, not in a component.
- A handler that chains two port calls belongs in `api` or `model`.
- Server data is not copied into client state or a store.
- The slice reads only its own message namespace; the text of an entity component is the exception.
