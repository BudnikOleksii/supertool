# apps/storybook — component playground

Storybook (React + Vite) for the design-system primitives of `packages/shared/ui`, the UI atoms of `packages/entities` and the forms of `packages/features`. It holds stories only, and `src/get-required-element.ts` for their `play` functions: no component lives here.

## Commands

```bash
pnpm --filter @supertool/storybook dev      # storybook dev on :6006
pnpm --filter @supertool/storybook build    # static build into storybook-static/ (git-ignored)
pnpm turbo run test --filter=@supertool/storybook --force   # every story as a Vitest test in headless Chromium
```

## Story tests and the a11y gate

- `@storybook/addon-vitest` turns every story into a Vitest test (`vitest.config.mts`, browser mode with `@vitest/browser-playwright`). A story fails when it throws, when its `play` function fails, or when axe reports a violation: `preview.ts` sets `a11y: { test: 'error' }` for all stories (decision T-87).
- `pnpm test` runs it. In CI it is the job `storybook` (T-122): in one turbo run with the API integration specs the browser iframes starve on the runner and time out. Locally the Chromium headless shell must be installed once: `pnpm --filter @supertool/storybook exec playwright install --only-shell chromium`.
- Fix a violation in the component or the story. Turning a rule off is allowed only per story, through `parameters.a11y.config.rules`, for a false positive (see below); never set `a11y.test` to `'todo'` or `'off'` to make the gate pass.
- The stories run in the `light` theme only.
- `vitest.config.mts` has two projects. A story with the tag `reduced-motion` runs only in `storybook-reduced-motion`, whose browser asks for less motion; every other story runs only in `storybook`. A tagged story first asserts that the media query matches, so in `storybook dev` it is red unless your browser asks for less motion. `Skeleton.stories.tsx` is the example.
- `@supertool/core` and `@supertool/config` are built to CommonJS, which Vite does not convert for a linked package. The aliases in `.storybook/main.ts` read their source instead (T-110).

## Stories

- When a component is added to `packages/shared/ui`, add its story in the same change.
- One file per component in `src/stories/`, named `<Component>.stories.tsx` (the glob in `.storybook/main.ts` picks up nothing else).
- Titles are `Primitives/<Component>` for `packages/shared/ui`, `Entities/<Component>` for `packages/entities` and `Features/<Component>` for `packages/features`.
- CSF3: a `meta` object with `component`, `tags: ['autodocs']` and `parameters: { layout: 'centered' }`, checked with `satisfies Meta<typeof Component>` and exported as default; stories are `StoryObj<typeof meta>`. `Button.stories.tsx` is the example to follow.
- A component with required props needs `args` on `meta`, even when every story has its own `render`; otherwise `StoryObj<typeof meta>` fails to type-check.
- When an open popup legitimately trips axe `aria-hidden-focus` (the trigger is hidden while focus is in the portal), turn off only that rule on that story through `parameters.a11y.config.rules`.
- A component that calls `usePorts()` needs a decorator with `PortsContext` (`@supertool/lib/src/ports-context/ports-context`) and a fake of the ports; `SignInForm.stories.tsx` is the example. Storybook may not import `@supertool/core`, so the fake is typed through the context.
- A component that reads messages needs `NextIntlClientProvider` with the messages in the story, because the message files belong to the apps; `CategoryPicker.stories.tsx` is the example.
- An interactive story wraps the component in a small `useState` component that keeps the controlled value (see `Select.stories.tsx`).
- Import components from their defining file (`@supertool/ui/src/<component>/<Component>`); there are no barrel files.

## Themes

`.storybook/preview.ts` loads the tokens from `packages/shared/ui/src/styles/` and switches `data-theme` between `light` and `dark` through the toolbar. Check a new or changed story in both themes; see [docs/ai/knowledge/visual-qa.md](../../docs/ai/knowledge/visual-qa.md).
