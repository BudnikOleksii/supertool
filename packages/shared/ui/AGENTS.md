# packages/shared/ui — `@supertool/ui`, the design system

Presentational components and the SCSS tokens. The only importer of `@base-ui/*` and `sonner` (T-14). It holds no domain types, no ports, no i18n and no Next.js: a component gets data through props and reports through callbacks. Source package: no build, consumers transpile it.

## Commands

```bash
pnpm turbo run test --filter=@supertool/ui --force    # vitest + jsdom
pnpm --filter @supertool/ui type-check
pnpm --filter @supertool/ui lint
```

## Layout (T-90)

```
src/<component>/<Component>.tsx          public: import @supertool/ui/src/<component>/<Component>
src/<component>/<Component>.module.scss  + <Component>.test.tsx next to it
src/<component>/<helper>.ts              used only by that component (use-combobox-keyboard.ts)
src/lib/                                 helpers shared by several components (cn, prepareAsChildProps)
src/styles/                              tokens, mixins, breakpoints: @use "@supertool/ui/src/styles/mixins"
```

- One flat directory per component, kebab-case after the component. No `components/`, `hooks/`, `types/`, `utils/`, `helpers/` or `constants/` directory at any depth (`slice-boundaries/slice-segments`), and no re-export-only file (`slice-boundaries/no-barrel-files`).
- A component's context is created with `createStrictContext` from `@supertool/lib/src/strict-context/create-strict-context`, declared next to the component and never exported (§10). That is the only import from `@supertool/lib`; from `@supertool/core` only `packages/shared/core/src/primitives` (`package-boundaries/shared-subpaths`).
- `toast` is exported by `toaster/Toaster.tsx`.
- A new or changed component gets its story in `apps/storybook` (see `apps/storybook/AGENTS.md`) and visual QA in both themes ([docs/ai/knowledge/visual-qa.md](../../../docs/ai/knowledge/visual-qa.md)).

## Facts that are not obvious

- `Select` and `Combobox` show a value that no option has as unknown, not as empty (`src/lib/get-choice.ts`). `Select` then gives Base UI `null` instead of the value: Base UI resets a value whose option leaves the mounted list, through `onValueChange`, although the user picked nothing.
- The texts of these states have English defaults. A caller passes a translated `unknownValueLabel` or `emptyMessage` (of `Select`) when a user can reach the state.
- `DateField` reports a date only inside its bounds, and `undefined` when it is cleared. A half-typed date is a draft that goes away with the focus.
- `BreadcrumbEllipsis` is read as the text of its `label`, English `More` by default: a caller passes a translated one. A text only for assistive technology takes the mixin `visually-hidden` (`src/styles/_mixins.scss`); its parent needs `position: relative`.
- The trigger of `Combobox` is its only `combobox`; the search input in the popup is a `searchbox`. One function, `changeOpen` in `use-combobox-search.ts`, opens and closes the popup: it also decides whether the focus returns to the trigger.
- `Autocomplete` is a text field with suggestions: its value is the typed text, and a choice is only reported. Base UI opens the list for real typing alone, so a test sends `inputType: 'insertText'`, and Playwright needs `pressSequentially`, not `fill`.
- `description` of a `Combobox` option is shown under its label and after it in the trigger; the search ignores it.
- `error` of `Combobox` is only the look. `errorId`, the id of the message on the screen, marks the trigger as invalid and described by it, and `fieldLabel` puts the name of the field before the value in the name of the trigger.
- `AccordionTrigger` puts its button into a heading, `h3` by default. The caller picks `headerTag` from the heading above it: `h2` right below the title of a page, `div` when the row is not a heading (its text holds an amount).
- `--page-padding-block` and `--page-padding-inline` (`tokens/metrics.scss`) are the padding of `<main>`. The frame (`packages/widgets`) sets it from them, and a screen that needs the full width of `<main>` cancels it with a negative margin of the same tokens (T-150). Never repeat the values.
- The spacing steps in `tokens/metrics.scss` are written out, because stylelint checks every `var(--spacing-N)` against them and cannot read a Sass loop.
