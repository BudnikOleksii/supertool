# Design

## 1. The check is the stylelint rule `no-unknown-custom-properties`

It is a built-in rule of the installed stylelint: a `var(--name)` without a fallback is an error when neither the same file nor a file of `referenceFiles` declares the name. `pnpm stylelint` has no cache and reads every style file, and CI runs its job for every change of a style file. A unit test in one package would read the files of the other packages, which turbo does not know as its inputs.

Tried on `main` with the steps 2 to 32 written out: exactly 21 errors, all `--spacing-1`. With step 1 added: none.

Three things follow:

- **The steps are written out in `metrics.scss`, without the `@for` loop.** stylelint does not run Sass, so it reads the loop as one property with the name `--spacing-#{$i}` and reports every step (370 errors). The 32 lines have the same values as the loop: `--spacing-3: calc(var(--spacing) * 3);`.
- **The token files are the reference files**, read with `postcss-scss`. The paths are absolute, built from `__dirname` of the shared config, so that lint-staged and an editor find them too.
- **Properties that code sets at run time are declared in one more reference file**, `packages/stylelint-config/runtime-properties.scss`: `--anchor-width`, `--available-width` and `--available-height` (Base UI), `--aspect-ratio` (`AspectRatio.tsx`) and `--bar-width` (the bars of the dashboard cards). The rule has no option to ignore names. No app loads this file; a comment in it says so and names who sets each property.

The rule covers every custom property, not only `--spacing-*`. That is wider than the story asks, costs nothing today and needs no code of our own. It does not report a `var()` with a fallback, because such a style has an effect.

## 2. Baselines

`test:e2e:update` rewrites only a baseline that differs by more than 1 % of its pixels. A shift of 4 px can stay below that, so the old picture would stay. This story runs `visual.spec.ts` with `--update-snapshots=all` and keeps only the files of screens that hold a changed place (`tasks.md`, 4.2).
