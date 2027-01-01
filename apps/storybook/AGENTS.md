# apps/storybook — component playground

Storybook (React + Vite) for the design-system primitives of `packages/shared/ui`, the UI atoms of `packages/entities` and the forms of `packages/features`. It holds the stories, `src/get-required-element.ts` for their `play` functions, and the browser tests of `src/browser-tests/`: no component lives here.

## Commands

```bash
pnpm --filter @supertool/storybook dev      # storybook dev on :6006
pnpm --filter @supertool/storybook build    # static build into storybook-static/ (git-ignored)
pnpm turbo run test --filter=@supertool/storybook --force   # every story and the browser tests, in headless Chromium
```

## Story tests and the a11y gate

- `@storybook/addon-vitest` turns every story into a Vitest test (`vitest.config.mts`, browser mode with `@vitest/browser-playwright`). A story fails when it throws, when its `play` function fails, or when axe reports a violation: `preview.ts` sets `a11y: { test: 'error' }` for all stories (decision T-87).
- `pnpm test` runs it. In CI it is the job `storybook` (T-122): in one turbo run with the API integration specs the browser iframes starve on the runner and time out. Locally the Chromium headless shell must be installed once: `pnpm --filter @supertool/storybook exec playwright install --only-shell chromium`.
- Fix a violation in the component or the story. Turning a rule off is allowed only per story, through `parameters.a11y.config.rules`, for a false positive (see below); never set `a11y.test` to `'todo'` or `'off'` to make the gate pass.
- Every story runs in the light and in the dark theme. `vitest.config.mts` has one project per theme and kind of story, and the theme is the `initialGlobals.theme` of the project:

  | Projects                                                          | Stories                                        |
  | ----------------------------------------------------------------- | ---------------------------------------------- |
  | `storybook-light`, `storybook-dark`                               | without the tag `reduced-motion`               |
  | `storybook-reduced-motion-light`, `storybook-reduced-motion-dark` | with the tag; the browser asks for less motion |

- The report names the project before the file, so it names the theme of a failure: `|storybook-dark (chromium)| src/stories/…`. One theme only: `pnpm --filter @supertool/storybook exec vitest run --project 'storybook*-dark'`.
- The project `browser-tests` runs `src/browser-tests/**/*.test.tsx`: plain Vitest tests in the same Chromium, without Storybook. A test belongs there only when it needs the real mouse, for example a colour under `:hover`: jsdom has no `:hover`, and the `userEvent` of a `play` function only sends events. The mouse is moved by the commands `hoverButton`, `pressMouse` and `releaseMouse` of `vitest.config.mts`. A test sets `data-theme` itself and loops over both themes (`disabled-button.test.tsx`). Alone: `pnpm --filter @supertool/storybook exec vitest run --project 'browser-tests*'`.
- `vitest.config.test.mts` runs in Node, in the project `config`. It fails when a theme or a kind of story is dropped from the config, which no story would notice.
- A story does not set `globals.theme`: that replaces the theme of the project, and the story is then checked twice in the same theme.
- A story with the tag `reduced-motion` first asserts that the media query matches, so in `storybook dev` it is red unless your browser asks for less motion. `Skeleton.stories.tsx` is the example.
- `@supertool/core` and `@supertool/config` are built to CommonJS, which Vite does not convert for a linked package. The aliases in `.storybook/main.ts` read their source instead (T-110).
- `@supertool/lib/src/i18n-navigation/navigation` loads `next/navigation`, which fails in Vite with "process is not defined". An alias in `.storybook/main.ts` replaces it with `.storybook/navigation-stub.tsx`, whose `Link` is a plain `<a>`. A story whose component uses another export of the module needs it in the stub.
- `next/navigation` itself has an alias too, `.storybook/next-navigation-stub.ts`, because `@supertool/lib/src/i18n-navigation/request-action` imports `unstable_rethrow` from it. The stub does nothing: no action of a story redirects. It has the same rule for another export.

## Stories

- When a component is added to `packages/shared/ui`, add its story in the same change.
- One file per component in `src/stories/`, named `<Component>.stories.tsx` (the glob in `.storybook/main.ts` picks up nothing else).
- Titles are `Primitives/<Component>` for `packages/shared/ui`, `Entities/<Component>` for `packages/entities` and `Features/<Component>` for `packages/features`.
- CSF3: a `meta` object with `component`, `tags: ['autodocs']` and `parameters: { layout: 'centered' }`, checked with `satisfies Meta<typeof Component>` and exported as default; stories are `StoryObj<typeof meta>`. `Button.stories.tsx` is the example to follow.
- A component with required props needs `args` on `meta`, even when every story has its own `render`; otherwise `StoryObj<typeof meta>` fails to type-check.
- The one exception to `StoryObj<typeof meta>` is a component with union props where each member requires a prop that the other one does not have (`createAction` or `updateAction` in `CategoryForm`): the type then asks every story for the prop of the other member, although `meta` has the `args`. Keep `satisfies Meta<typeof Component>`, and type the stories with the member they show, taken from the props with `Extract`: `StoryObj<EditFormProps>` in `CategoryForm.stories.tsx`. Other unions (`Button`, `Accordion`) follow the rule.
- When an open popup legitimately trips axe `aria-hidden-focus` (the trigger is hidden while focus is in the portal), turn off only that rule on that story through `parameters.a11y.config.rules`.
- A component that calls `usePorts()` needs a decorator with `PortsContext` (`@supertool/lib/src/ports-context/ports-context`) and a fake of the ports; `SignInForm.stories.tsx` is the example. Storybook may not import `@supertool/core`, so the fake is typed through the context.
- A component that reads messages needs `NextIntlClientProvider` with the messages in the story, because the message files belong to the apps; `CategoryPicker.stories.tsx` is the example.
- An interactive story wraps the component in a small `useState` component that keeps the controlled value (see `Select.stories.tsx`).
- Import components from their defining file (`@supertool/ui/src/<component>/<Component>`); there are no barrel files.

## Font

`next/font` does not exist in Vite, so `.storybook/preview.ts` loads the font of the app from `@fontsource/montserrat`: `<weight>.css`, which holds every subset with its `unicode-range`, not `latin-<weight>.css`. The story `Primitives/Typography`, `Ukrainian`, fails when a weight or the Cyrillic letters are lost.

## Themes

`.storybook/preview.ts` loads the tokens from `packages/shared/ui/src/styles/` and switches `data-theme` between `light` and `dark` through the toolbar. Check a new or changed story in both themes; see [docs/ai/knowledge/visual-qa.md](../../docs/ai/knowledge/visual-qa.md).
