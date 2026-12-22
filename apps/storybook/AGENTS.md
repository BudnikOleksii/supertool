# apps/storybook — component playground

Storybook (React + Vite) for the design-system primitives of `packages/shared/ui` and the composed widgets of `packages/widgets`. It holds stories only: no component lives here.

## Commands

```bash
pnpm --filter @supertool/storybook dev      # storybook dev on :6006
pnpm --filter @supertool/storybook build    # static build into storybook-static/ (git-ignored)
```

## Stories

- When a component is added to `packages/shared/ui`, add its story in the same change.
- One file per component in `src/stories/`, named `<Component>.stories.tsx` (the glob in `.storybook/main.ts` picks up nothing else).
- Titles are `Primitives/<Component>` for `packages/shared/ui` and `Widgets/<Component>` for `packages/widgets`.
- CSF3: a `meta` object with `component`, `tags: ['autodocs']` and `parameters: { layout: 'centered' }`, checked with `satisfies Meta<typeof Component>` and exported as default; stories are `StoryObj<typeof meta>`. `Button.stories.tsx` is the example to follow.
- A component with required props needs `args` on `meta`, even when every story has its own `render`; otherwise `StoryObj<typeof meta>` fails to type-check.
- When an open popup legitimately trips axe `aria-hidden-focus` (the trigger is hidden while focus is in the portal), turn off only that rule on that story through `parameters.a11y.config.rules`.
- An interactive story wraps the component in a small `useState` component that keeps the controlled value (see `Select.stories.tsx`).
- Import components from their defining file (`@supertool/ui/src/<component>/<Component>`); there are no barrel files.

## Themes

`.storybook/preview.ts` loads the tokens from `packages/shared/ui/src/styles/` and switches `data-theme` between `light` and `dark` through the toolbar. Check a new or changed story in both themes; see [docs/ai/knowledge/visual-qa.md](../../docs/ai/knowledge/visual-qa.md).
