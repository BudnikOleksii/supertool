# Tasks

Story: #394

Read `design.md` first. Scenario names refer to `specs/navigation/spec.md`. Files that change:

- `packages/shared/ui/src/styles/tokens/metrics.scss`
- `packages/stylelint-config/{index.js,package.json,runtime-properties.scss}`, `pnpm-lock.yaml`
- `apps/e2e/src/support/element-box.ts`, the new `small-space.ts` beside it, `apps/e2e/src/specs/{dashboard,categories,transactions,import,onboarding,export,mobile-drawer}.spec.ts`, and the new `user-menu.spec.ts` beside them
- `apps/storybook/src/stories/Field.stories.tsx`
- `apps/e2e/baselines/`: only the files of 4.2
- docs: section 5

The 21 places keep `var(--spacing-1)`. A place changes its own style file only when 4.1 shows that 4 px looks wrong there.

## Proof of each behaviour

A story with `play` runs in the Chromium of the CI job `storybook`. It is used only for a field with two errors, the one part that no screen of the app shows: every `FieldError` of the app gets one message.

| Behaviour | Proof | Tasks |
|---|---|---|
| B1 | the tests of B2: each measures 4 px in the browser | 1.2, 2.1 to 2.8 |
| B2, dashboard cards | `apps/e2e/src/specs/dashboard.spec.ts` | 2.1 |
| B2, category pages | `apps/e2e/src/specs/categories.spec.ts`, `apps/e2e/src/specs/transactions.spec.ts` | 2.2, 2.3 |
| B2, import | `apps/e2e/src/specs/import.spec.ts` | 2.4 |
| B2, onboarding | `apps/e2e/src/specs/onboarding.spec.ts` | 2.5 |
| B2, dropdown menu | `apps/e2e/src/specs/export.spec.ts` for the padding, `apps/e2e/src/specs/user-menu.spec.ts` for the separator | 2.6 |
| B2, form field | `apps/storybook/src/stories/Field.stories.tsx` | 2.7 |
| B2, sidebar | `apps/e2e/src/specs/mobile-drawer.spec.ts` | 2.8 |
| B3 | `apps/e2e/src/specs/visual.spec.ts`: the ten baselines of 4.3 do not change | 4.3 |

## 1. The lint rule and the step (A1, B1)

- [x] 1.1 Write the steps 2 to 32 out in `metrics.scss` in place of the loop, with the same values. Add the rule, the reference files and `runtime-properties.scss` (`design.md` 1). Declare `postcss-scss` in `packages/stylelint-config/package.json` with the exact version of the lockfile. `pnpm stylelint` fails with exactly 21 errors, all `--spacing-1`. Keep this output for the PR body: it is the failure on the code before the change.
- [x] 1.2 Do section 2 up to the red runs, then add `--spacing-1: calc(var(--spacing) * 1);`. `pnpm stylelint` is green.
- [x] 1.3 The rule also runs for a single file, as lint-staged calls it: `pnpm exec stylelint packages/shared/ui/src/field/Field.module.scss` is green, and in the scratch worktree a style with `var(--spacing-33)` fails.

## 2. The places in the browser (B2)

Write each test before 1.2 and see it fail with 0 px. Measure the space between two neighbours, not the value of the style. Add to `element-box.ts` a function that returns the spaces between the direct children of a container, for a column and for a row; `getSpaceBetween` stays. Every space is 4 px, within the rounding of half a pixel. Each container has at least two children, otherwise the test shows nothing: check that the list of spaces is not empty.

- [x] 2.1 `dashboard.spec.ts`, `/dashboard?dateFrom=2024-12-01&dateTo=2024-12-31`, five places: label and amount of a figure (`DashboardSummary`), label and field of the two date filters (`DashboardFilters`; measure from the label to its control, because the "Type" filter is a `Select`, which may render a hidden input), the text line and the bar of a row in "Top categories" and in "Expenses by category", the two lines of a row in "Recent transactions".
- [x] 2.2 `categories.spec.ts`, three places: the title and the description of the page (`CategoriesScreen`), "Edit" and "Delete" of a row (`.actions` in `CategoryTree`), two subcategories of an open category (`.childList`). The existing test of a short name on a phone stays green: the row stays on one line although its buttons are 4 px wider.
- [x] 2.3 `transactions.spec.ts`, by category, three places: two subcategories of an open category (`ByCategoryAccordion`; the sample file has one per category, so the test needs data with two), the lines of a transaction of one category (`CategoryDetailList`), the icon and the text of "Back to categories" (`CategoryTransactionsScreen`; the text is a text node, so compare the right edge of the icon with the left edge of a `Range` around the text).
- [x] 2.4 `import.spec.ts`, three places: the name and the size of a chosen file (`ImportDropzone`), two row errors (`ImportErrorPanel`, with `MANY_ERRORS_FILE`), two groups of similar names (`NearDuplicateAlert`; `SIMILAR_NAMES_FILE` has one group, so the test needs a file with two).
- [x] 2.5 `onboarding.spec.ts`, one place: the lines of the result, in the test "completes with a currency and the default categories".
- [x] 2.6 The menu, two places. `export.spec.ts`: the first item of the open menu starts 4 px inside the border of the menu, at the top and on the left. `user-menu.spec.ts` (new): on `/dashboard` the operator opens the user menu (`getByRole('banner').getByRole('button', { name: 'Operator' })`, as in `theme.spec.ts`); each of its two separators (`UserMenu.tsx`) has 4 px to the part above it and to the part below it. The test chooses nothing in the menu, so it changes no data. In both specs wait for the end of the opening transition before the measurement.
- [x] 2.7 `Field.stories.tsx`, one place: `play` of `WithSeveralErrors` measures 4 px between the two messages.
- [x] 2.8 `mobile-drawer.spec.ts`, three places: two entries of the navigation (`.nav`), "Transactions" and its open group (`.group`), two entries of the open group (`.submenu`).
- [x] 2.9 Run each changed spec by hand (`pnpm --filter @supertool/e2e test:e2e --build src/specs/<name>.spec.ts`) and `pnpm turbo run test --filter=@supertool/storybook --force`.

## 3. The places together

- [x] 3.1 `git grep -e '--spacing-1\b' -- packages apps` lists the same 21 uses as before, plus the definition. A place that gets another step in 4.1 is the only allowed difference.

## 4. The look (A2, A3, B3)

- [x] 4.1 Visual QA (`docs/ai/knowledge/visual-qa.md`) of every place of section 2 before (`main`) and after, on a desktop and on a phone, in both themes for the menus and the sidebar. The menus are two: the open "Export" menu and the open user menu, which shows the separators. For the two field errors it is the story, at both widths. Look closer where a padding is there already: `.childRow` in `CategoryTree` and the entries of the sidebar. Where 4 px looks wrong, the place gets the right step, its test and the scenario in the delta get that value, and the PR body names it.
- [x] 4.2 Run `pnpm --filter @supertool/e2e test:e2e --build --update-snapshots=all src/specs/visual.spec.ts`, look at every changed PNG, and commit at most these 14: the five signed-in screens on `desktop`, and `dashboard` and `categories` on `mobile`, each in both themes. Then `visual.spec.ts` without the update flag is green.
- [x] 4.3 The other ten baselines stay as they are: `sign-in` on both sizes, and `transactions`, `transactions-by-category` and `settings` on `mobile`. When the run rewrites one of them, compare it with `main` first: a shift comes from this change and is a defect; a difference that `main` has too is not committed, and the PR body names it.

## 5. Docs and archive

- [x] 5.1 `.claude/rules/styles.md`: stylelint refuses a custom property that no token file declares; a property that code sets at run time goes into `runtime-properties.scss`. `packages/shared/ui/AGENTS.md`: the steps in `metrics.scss` are written out because stylelint cannot read a Sass loop. `apps/e2e/AGENTS.md`: `test:e2e:update` leaves a baseline whose difference is below the tolerance; after a small intended shift run `test:e2e` with `--update-snapshots=all` instead.
- [x] 5.2 Apply the delta to `docs/specs/navigation/spec.md`.
- [x] 5.3 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-4-px-spacing-step/`.

## 6. Gates

- [x] 6.1 `pnpm gates` is green in the last commit of the branch (A4).
