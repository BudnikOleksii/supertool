# Tasks

Story: #486

Cause: `Alert` is a grid with a `1fr` column, which is never narrower than the minimum width of its text. The global `overflow-wrap: break-word` of `p` does not make that width smaller, so a long word widens the column, the message and the page. `overflow-wrap: anywhere` does make it smaller. `DishRows.module.scss` and `DeleteDishButton.module.scss` of the same slice already use it for the same name.

Files that change:

- `packages/features/src/dishes-manage/ui/DishSavedNotice.tsx` and `DishSavedNotice.module.scss` (new)
- `apps/e2e/src/specs/dishes.spec.ts`
- `docs/specs/dishes/spec.md`, and this folder

The shared `Alert`, the messages and `apps/e2e/baselines/` do not change: this is the alert that names a dish, and no baseline shows the page of the dishes.

## Proof of each item

| Item | Proof |
|---|---|
| B1 | `apps/e2e/src/specs/dishes.spec.ts` (1.1), on a phone and on a desktop |
| B2 | the same test (1.1), on a phone and on a desktop |
| A1 | 1.1 fails before 1.2 and passes after it; the PR body shows both runs |
| A2 | 2.3 |

jsdom computes no layout, so no unit test can show this.

## 1. The message wraps

- [x] 1.1 Test in `dishes.spec.ts`, once with `PHONE_VIEWPORT` and once with `DESKTOP_VIEWPORT` (`src/constants/viewport.ts`). Open the page, then set the size (the link of the sidebar is not visible on a phone), and save a dish whose name is 100 times the letter `W`. Wait for the row in the list and for `document.fonts.ready`. With the helpers of `src/support/element-box.ts`:
  - the text of the message is exactly `The dish “<name>” was saved.`, and it takes more than one line (`checkIsOnOneLine` is `false`);
  - the text is inside the content box of the alert (`checkIsTextInsideContentBox`). `checkHasSideOverflow` of the text does not show the bug, because the element of the text grows with the name;
  - the page has no sideways scroll (`checkHasSideOverflow(page.locator('html'))` is `false`).

  Run it with `pnpm --filter @supertool/e2e test:e2e --build src/specs/dishes.spec.ts` and keep the output: both sizes fail.
- [x] 1.2 `DishSavedNotice.module.scss` with a class `description` that has `overflow-wrap: anywhere`, set on the `AlertDescription` of `DishSavedNotice.tsx`. Run the command of 1.1 again and keep the output: the whole spec file is green.

## 2. Visual QA, archive and gates

- [x] 2.1 Visual QA as `docs/ai/knowledge/visual-qa.md` says: the message with the long name and with a short one, in both themes, at 1440×900 and on a Pixel 7. The short message looks as before.
- [x] 2.2 Apply the delta to `docs/specs/dishes/spec.md` and move this folder to `docs/changes/archive/<YYYY-MM-DD>-saved-dish-message-overflows/`.
- [x] 2.3 `pnpm gates` is green on the last commit of the branch.
