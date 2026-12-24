# Tasks

Story: #230

Files that change:

- `packages/features/src/transactions-import/ui/import-flow/`: `format-file-size.ts`, `format-file-size.test.ts`, `ImportDropzone.module.scss`, `ImportDropzone.test.tsx`, `ImportErrorPanel.test.tsx`
- `packages/features/src/transactions-import/ui/near-duplicate-alert/NearDuplicateAlert.module.scss`
- `packages/features/src/transactions-import/ui/test-support/TestMessages.tsx`
- `docs/specs/import-export/spec.md`, `docs/modernization/tasks/DEBT-06-design-system-a11y.md`, `docs/modernization/workstreams/ws4-sdd.md`, and this folder

The delta holds behaviour 3 only. Behaviours 1, 2 and 4 are layout: visual QA proves them (section 4), so they are no scenarios.

## 1. The size and its unit (behaviour 3)

`Intl.NumberFormat` puts a plain space between the number and the unit in both locales. The messages hold only `{maxSize}`, so they do not change: the fix is in `formatFileSize`, which the hint, the file card and the message "file too large" all use.

In the tests write the character as the escape `\u00A0`, never as an invisible literal. Compare `textContent`: `getByText` turns a no-break space into a plain one, so it cannot tell them apart.

- [x] 1.1 Test in `format-file-size.test.ts`: the expected texts have `\u00A0` before the unit. Cover bytes, kilobytes and megabytes, each in `en` and in `uk`. Fails on `main`.
- [x] 1.2 Give `TestMessages` an optional prop `locale` (`'en' | 'uk'`, default `'en'`). The messages stay English; the locale changes the format of the size.
- [x] 1.3 Test in `ImportDropzone.test.tsx` (`it.each` over `en` and `uk`): the `textContent` of the hint ends with `5.2\u00A0MB` or `5,2\u00A0МБ`. Fails on `main`.
- [x] 1.4 Test in `ImportDropzone.test.tsx` (`it.each` over `en` and `uk`): with a file of 1,500,000 bytes the `textContent` of its size is `1.5\u00A0MB` or `1,5\u00A0МБ`. Fails on `main`.
- [x] 1.5 In `format-file-size.ts`, replace the whitespace in the result of every branch with `\u00A0`, through a named constant.
- [x] 1.6 Update the two existing assertions that compare `textContent` with "5.2 MB" (`ImportDropzone.test.tsx`, "shows the message of a rejected file"; `ImportErrorPanel.test.tsx`, `fileTooLarge`) to `5.2\u00A0MB`. The `getByText` assertions and `apps/e2e/src/specs/import.spec.ts` stay as they are.

## 2. The list of similar names (behaviour 1)

- [x] 2.1 In `NearDuplicateAlert.module.scss`, put `.clusterList` into the second column of the grid with `grid-column: 2`: the title and the description fill its first two rows, so the list lands under them. Use the number, not the area name `title` or `description`: that name belongs to the CSS module of `Alert`. `packages/shared/ui` and the markup do not change.

## 3. The file card on a phone (behaviours 2 and 4)

- [x] 3.1 In `ImportDropzone.module.scss`, let `.fileCard` wrap (`flex-wrap: wrap`) below `breakpoints.media-m`, so that a long name takes a row of its own and the buttons go under it, while a short name that fits stays beside them. From `media-m` up the card does not wrap.
- [x] 3.2 Below `media-m`, let `.fileActions` shrink and wrap as well, so that the longer Ukrainian buttons never leave the card. From `media-m` up it keeps `flex-shrink: 0` and does not wrap. `.fileMeta` keeps `min-width: 0` and `.fileName` keeps `overflow-wrap: anywhere`: a name of 60 characters is wider than the card on a phone and must break inside it.

## 4. Visual QA

Follow `docs/ai/knowledge/visual-qa.md`. Take every capture on `main` (before) and on the branch (after), in both themes and both locales, on desktop (1440×900) and on a phone (390 px wide). They are evidence for the PR and are not committed. Start each run from the same data, because an import changes it.

- [x] 4.1 `/transactions/import`: the empty import area, a short file name, a file name of 60 characters without spaces, and the preview and the report of a file with names that look alike (for example "Coffee" and "coffee").
- [x] 4.2 The categories step of onboarding, with an account that has not finished onboarding: the empty import area, the short and the long file name, and the preview with names that look alike.
- [x] 4.3 Check on the captures: the list starts at the left edge of the title and stands under the description; at 390 px the long name does not share its row with the buttons; no size is torn from its unit; the file card on desktop is the same as on `main`.
- [x] 4.4 At 390 px with the long name, `document.documentElement.scrollWidth` is not greater than `clientWidth`, and the name and both buttons lie inside the card, in both locales and on both screens.
- [x] 4.5 Run axe on the states of 4.1 and 4.2 on `main` and on the branch: the branch has no violation that `main` does not have.
- [x] 4.6 Stop the servers, and remove the containers, the volumes and the worktree of `main` you created.

## 5. Docs and archive

- [x] 5.1 `DEBT-06`, rows 16, 17 and 18: the verdict becomes "done in #230: …", with one clause on what changed.
- [x] 5.2 `ws4-sdd.md`, backlog row 18: add `**Done:** #230.`, as in row 17.
- [x] 5.3 Apply the delta: add the requirement to `docs/specs/import-export/spec.md`, after "A file of transactions can be chosen or dropped for the import".
- [x] 5.4 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-import-screen-reads-well/`.

## 6. Gates and PR body

- [x] 6.1 `pnpm turbo run test --filter=@supertool/features --force`
- [x] 6.2 `git diff origin/main --stat` lists only the files named at the top: nothing under `apps/e2e/baselines/` or `packages/shared/ui/`, and no raised `lint:arch` limit.
- [x] 6.3 `pnpm gates` is green on the last commit of the branch. Keep its last line for the PR body.
- [x] 6.4 PR body: the captures before and after, the results of 4.4 and 4.5, the last line of 6.3, and a true `Knowledge delta:` line.

## 7. Fix round 1 (review of PR #231)

The plan left behaviours 1, 2 and 4 to visual QA alone. The review asked for a test in the repository, so a browser test now shows each of them.

- [x] 7.1 `apps/e2e/src/specs/import.spec.ts`, "import: the layout": the list of similar names under the description and in the column of the title; the buttons under a name of 60 characters at 390 px; name and buttons in one row at 768 px and 1440 px. The box helpers of `dashboard.spec.ts` move to `apps/e2e/src/support/element-box.ts`, and the file card gets a `data-testid`, because no role or label names it.
- [x] 7.2 `TestMessages` takes its locale type from `LocaleCode` of `@supertool/config`.
