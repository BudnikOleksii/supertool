---
paths:
  - 'apps/**/*.{scss,css}'
  - 'packages/**/*.{scss,css}'
---

# Styles Conventions

Only what stylelint does not check. File naming is in the root `AGENTS.md` → Conventions.

- Use SCSS modules co-located with the component: `ComponentName.module.scss`.
- Style exclusively with the design tokens from `packages/shared/ui/src/styles/tokens/` — semantic theme vars (`--primary`, `--on-surface`, `--surface-container`, `--outline-variant`, … from `theme.scss`, themed via `[data-theme]`), type scale (`--font-body-m-size`, … from `fonts.scss`), `--spacing-N`/`--radius-*` (`metrics.scss`), `--shadows-N` (`shadows.scss`). Never invent ad-hoc colors/sizes; extend the token files instead.
- stylelint refuses a `var(--name)` without a fallback when neither the same file nor a token file declares the name (`no-unknown-custom-properties`). Declare a property that code sets at run time in `packages/stylelint-config/runtime-properties.scss`.
- On a `--*-container` background use the matching `--on-*-container` text colour, never the strong `--on-primary` / `--on-secondary` / `--on-error` (about 1.3:1 contrast).
- Import mixins/breakpoints explicitly per file and use them namespaced: `@use "@supertool/ui/src/styles/mixins";` → `@include mixins.hover`, `@use "@supertool/ui/src/styles/breakpoints";` → `@include breakpoints.media-m` (inside `packages/shared/ui` use relative paths, e.g. `@use "../styles/mixins";`)
- Use mobile-first approach for responsive design. Write base styles for mobile, then add desktop overrides with media queries.
- When overriding `@supertool/ui` component styles, use double class selector
- Use CSS display properties with media queries for responsive element visibility:

```scss
@use "@supertool/ui/src/styles/breakpoints";

.customButton.customButton {
  background: var(--primary);
}

.mobileButton.mobileButton {
  @include breakpoints.media-l {
    display: none;
  }
}

.desktopButton.desktopButton {
  display: none;

  @include breakpoints.media-l {
    display: block;
  }
}
```
