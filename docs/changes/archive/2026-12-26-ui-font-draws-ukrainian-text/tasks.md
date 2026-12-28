# Tasks

Story: #337

Read `design.md` first. Files that change:

- `packages/app-shell/src/document/AppDocument.tsx`, `AppDocument.test.tsx` (new), `packages/app-shell/.oxlintrc.json`
- `packages/shared/ui/src/styles/tokens/fonts.scss`
- `apps/money-tracker/src/app/[locale]/unreachable-api.test.tsx` (the mock of the font)
- `apps/storybook/.storybook/preview.ts`, `apps/storybook/package.json`, `pnpm-lock.yaml`, `apps/storybook/src/stories/Typography.stories.tsx`
- `apps/e2e/src/specs/font.spec.ts` (new), `apps/e2e/src/support/platform-fonts.ts` (new), `apps/e2e/baselines/*.png`
- `packages/app-shell/AGENTS.md`, `apps/storybook/AGENTS.md`, `docs/modernization/tasks/DEBT-06-design-system-a11y.md`, `docs/specs/navigation/spec.md`, and this folder
- a component style only when the visual QA of 4.2 finds a broken control

## Proof of each behaviour

| Behaviour | Proof | Steps |
| --- | --- | --- |
| B1 | `packages/app-shell/src/document/AppDocument.test.tsx` for the family, the subsets and the weights; `apps/e2e/src/specs/font.spec.ts` for what the browser draws in both languages | 1.1, 2.2 |
| B2 | `apps/e2e/src/specs/font.spec.ts`, the typed characters; the look by eye in 4.1 | 2.3, 4.1 |
| B3 | `apps/storybook/src/stories/Typography.stories.tsx`, story `Ukrainian` | 3.1 |
| B4 | `apps/e2e/src/specs/font.spec.ts`, the requests for font files | 2.4 |

## 1. The font of the app (B1)

- [x] 1.1 `AppDocument.test.tsx`, before the code: mock `next/font/google` with a `Montserrat` that records its options, and `AppProviders`. It expects the subsets `latin` and `cyrillic`, the weights 400, 500, 600, 700 and 800, the variable `--default-font-family`, and the returned class on `<body>`.
- [x] 1.2 `AppDocument.tsx`: `Montserrat` with `subsets: ['latin', 'cyrillic']`; the other options stay. `.oxlintrc.json`: `capIsNewExceptions` names `Montserrat` instead of `Poppins`. `unreachable-api.test.tsx`: the mock exports `Montserrat`.
- [x] 1.3 `fonts.scss`: `--default-font-family: "Montserrat", sans-serif`. No size, line height, weight or tracking changes.
- [x] 1.4 For the PR body (A1): in a scratch worktree take `'cyrillic'` out of `subsets`, run the test of 1.1 and copy the failure.

## 2. What the browser draws (B1, B2, B4)

- [x] 2.1 `platform-fonts.ts`: a helper that returns the fonts which drew the visible text of a page or of one element, as `design.md` 3 describes. It leaves out `aria-hidden` elements: the arrows ▲ and ▼ of `Select` and `Combobox` are drawn by a font of the device today and stay so.
- [x] 2.2 `font.spec.ts`, signed out: `/` and `/uk` are drawn with Montserrat only. Signed in as the operator, read-only: the same for `/transactions?period=2024-12` and `/uk/transactions?period=2024-12`. Each case first expects that the helper found text.
- [x] 2.3 On `/uk/sign-up` fill the first name with `іїєґ ІЇЄҐ ₴` and do not submit: the field is drawn with Montserrat only.
- [x] 2.4 For `/` and `/uk`, collect the requests of the type `font` from before the navigation until `document.fonts.ready`: there is at least one, and the origin of each is the origin of the page.
- [x] 2.5 Run it: `pnpm --filter @supertool/e2e test:e2e --build src/specs/font.spec.ts`. For the PR body (A2): the fonts it reports for the English and the Ukrainian page, and its failure on the old font, from a scratch worktree with the new spec on `HEAD` before 1.2.

## 3. Storybook (B3)

- [x] 3.1 Story `Ukrainian` in `Typography.stories.tsx`, before the import changes, with a text that holds і, ї, є, ґ and ₴. `play` expects that the computed family of the text starts with Montserrat, and for each weight and each of these characters that `document.fonts.load` returns a loaded Montserrat face with a limited `unicodeRange` (`design.md` 4).
- [x] 3.2 Replace `@fontsource/poppins` with `@fontsource/montserrat` 5.3.1, exact, in `package.json` and the lockfile. `preview.ts` imports `@fontsource/montserrat/400.css`, `500.css`, `600.css`, `700.css` and `800.css`.
- [x] 3.3 `pnpm turbo run test --filter=@supertool/storybook --force`. The new font can let axe measure text that it skipped before: fix a violation in the component or the token, never by turning a rule off.

## 4. Visual QA and baselines

- [x] 4.1 By eye, in the app and in the story `Ukrainian`: і, ї, є, ґ and ₴ in the regular and the bold weight. The PR body names every sign that the font does not have, the arrows ▲ and ▼ included (B2).
- [x] 4.2 Visual QA through `docs/ai/knowledge/visual-qa.md`, English and Ukrainian, light and dark, 1440×900 and Pixel 7 (A3), compared with `main`. Look first at the buttons, the tabs, the table headers, the sidebar (open, collapsed and as a drawer), the badges, the amounts in the lists and the cards of the dashboard. Pages: landing, sign-in, sign-up, onboarding, dashboard, transactions, by category, add transaction, import, categories, settings. Open states: a select, a combobox, the user menu, the delete dialog.
- [x] 4.3 When a control is cut, overlaps or wraps so that it breaks, fix the style of that component only, with a browser test in `apps/e2e` that fails without the fix. No new type scale, weight or text. List each fix in the report.
- [x] 4.4 Write all 24 baselines again: `pnpm --filter @supertool/e2e test:e2e --build --update-snapshots=all src/specs/visual.spec.ts`. Not `test:e2e:update`: it keeps a picture whose difference is below the 1% limit, and that one would still show the old font. Look at every PNG, then run the spec once without the update. The PR body says that the font is the only reason of the change, and names the fixes of 4.3 if there are any (A4).
- [x] 4.5 Run the e2e specs that measure boxes: `src/specs/landing.spec.ts`, `src/specs/dashboard.spec.ts` and `src/specs/import.spec.ts`.

## 5. Docs and archive

- [x] 5.1 `packages/app-shell/AGENTS.md`: the font is Montserrat, `subsets` only selects what is preloaded, and the same family is named in `fonts.scss` and in `preview.ts` of Storybook. `apps/storybook/AGENTS.md`: `preview.ts` loads the font of the app from `@fontsource/montserrat`, with every subset.
- [x] 5.2 Row 15 of DEBT-06: "done in #337" with one line on how (A5). `git grep -i poppins` then finds only `docs/history/`, the archive and the finished DEP cards, which are records of the past.
- [x] 5.3 Apply the delta to `docs/specs/navigation/spec.md` and move this folder to `docs/changes/archive/<YYYY-MM-DD>-ui-font-draws-ukrainian-text/` (A6).
- [x] 5.4 A true `Knowledge delta:` line for the PR body that names the files of 5.1 (A8).
- [x] 5.5 `pnpm turbo run test --filter=@supertool/app-shell --filter=@supertool/money-tracker --filter=@supertool/storybook --force`, then `pnpm gates` green in the last commit of the branch (A7).
