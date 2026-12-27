# Tasks

Story: #350

Read `design.md` first: where the space of a row lives on a phone, and how the area to tap stays as large as it is.

Files that change:

- `packages/features/src/categories-manage/ui/CategoryTree.module.scss`
- `packages/features/src/categories-manage/ui/CategoryTree.tsx`, only for the class of the name of a subcategory. Both files and the test move here from `ui/category-list/`: Storybook may import only the public files of a slice (`slice-boundaries/slice-public-api`), and `CategoryList` is an async server component. The delete dialog stays private, in `ui/category-tree/`
- new `apps/storybook/src/stories/CategoryTree.stories.tsx` (the component has no story yet)
- `apps/e2e/src/specs/categories.spec.ts`, and `apps/e2e/src/support/element-box.ts` when a measuring helper fits there
- `apps/e2e/baselines/categories-light--mobile.png` and `categories-dark--mobile.png`
- `docs/specs/categories/spec.md`, and this folder

`packages/shared/ui`, the messages and the font stay as they are.

## Proof of each behaviour

Scenario names refer to the delta in `specs/categories/spec.md`. All browser tests are in `apps/e2e/src/specs/categories.spec.ts`; they use an account of their own (`accountTest`).

| Behaviour | Proof | Tasks |
| --- | --- | --- |
| B1 | `categories.spec.ts`: "The buttons do not fit next to the name" | 1.1, 1.2 |
| B2 | `categories.spec.ts`: "A short name on a phone", "A long name on a desktop"; the unchanged desktop baselines in `visual.spec.ts` | 1.1, 1.3 |
| B3 | `categories.spec.ts`: "The longest name without a space", "The area to tap of a row" | 2.1, 2.2 |
| B4 | `categories.spec.ts`: "A subcategory with a long name" | 3.1, 3.2 |

Heights and positions are measured with `getBox`, after `document.fonts.ready`, with a tolerance of 1px. "Phone" is `PHONE_VIEWPORT`, "desktop" is `DESKTOP_VIEWPORT`.

## 1. A main category (B1, B2)

- [x] 1.1 Test, before the code: the account has the main categories "Їжа" and `LONG_CATEGORY_NAME`. On a phone, on `/categories` and on `/uk/categories`:
  - in the row of "Їжа" the buttons are on the line of the name, and the row is 56px high;
  - in the long row the top of the buttons is not above the bottom of the name, and the distance between them is not more than the distance between the top of the row of "Їжа" and the top of its buttons (12px). The present layout has 24px, so this fails.
- [x] 1.2 `CategoryTree.module.scss`: the phone styles of `design.md` 1 for `.row` and `.trigger`, with the present values from `breakpoints.media-m` up.
- [x] 1.3 Test on a desktop: the long name and its buttons are on one line, and the row is 56px high.
- [x] 1.4 For the PR body (A1): the failure of the test of 1.1 on the present layout, with the measured distance. When the code already exists, run the test in a scratch worktree (`phase-rules.md`, "Old or broken code").

## 2. Readable names and the area to tap (B3)

- [x] 2.1 Test on a phone: a main category and a subcategory under it, each with a name of 100 letters without a space. With the main category open, both names and all buttons are inside their rows (`checkIsInside`), and `html` has no side overflow. Then `overflow-wrap` and `text-align` of the names (`design.md` 3).
- [x] 2.2 Test on a phone, for "Їжа" and for `LONG_CATEGORY_NAME`: `document.elementFromPoint` at the x of the name, 2px below the top of the row and 54px below it, gives an element inside the trigger. In the long row the free place to the left of the buttons does too, and a click there opens the category. The box of Edit and of Delete is at least 32px high, and the points 2px inside its top and bottom edge give the button itself. Then the `::after` of the trigger (`design.md` 2).

## 3. A subcategory (B4)

- [x] 3.1 Test on a phone, on `/uk/categories`, before the code: under an open main category are the subcategories "Чай" and `LONG_CATEGORY_NAME`. The buttons of "Чай" are on the line of the name. The buttons of the long one are under the name, not above its bottom edge, and the distance is within the same limit of 12px. Today they stay next to a name that is broken over two lines, so this fails. The test needs the Ukrainian labels: with the shorter English ones this name fits next to its buttons at 390px, before and after the change.
- [x] 3.2 `.childRow`: the phone styles of `design.md` 4, with the present values from `breakpoints.media-m` up.
- [x] 3.3 Test on a desktop, on `/uk/categories` with the names of 3.1: the buttons of the long subcategory are on the line of the name.

## 4. Story, visual QA and baselines

- [x] 4.1 `CategoryTree.stories.tsx`, title `Features/CategoryTree`, by the rules of `apps/storybook/AGENTS.md`: the messages come from `NextIntlClientProvider` in the story, `deleteAction` is `fn()`. Stories: short names, long names (main category and subcategory; `play` opens the main category), and no categories. The phone styles depend on the viewport, not on the container, so the story with long names sets a phone viewport through `globals`, as `Select.stories.tsx` does; a narrow wrapper would show the desktop styles. Its subcategory has a name that wraps with the labels of the story.
- [x] 4.2 `pnpm turbo run test --filter=@supertool/storybook --force`.
- [x] 4.3 `pnpm --filter @supertool/e2e test:e2e --build src/specs/categories.spec.ts`.
- [x] 4.4 `pnpm --filter @supertool/e2e test:e2e:update --build src/specs/visual.spec.ts`. Look at every changed PNG: only the two phone baselines of the categories page may change. Then run the spec once without the update. The PR body says why they change (A3).
- [x] 4.5 Visual QA through `docs/ai/knowledge/visual-qa.md` (A2): `/categories` and `/uk/categories`, light and dark, Pixel 7 and 1440×900, with a long row closed and open. Also look at the keyboard focus outline of the trigger on a phone. The baselines and these captures run on the clean seed; there the long rows are main categories only. Captures of a long subcategory need an account of their own, never the operator, and `/uk/categories` or a name longer than `LONG_CATEGORY_NAME`, which does not wrap in English. The PR body names the checkout that served the app and says that the captures ran on the clean seed.

## 5. Archive and gates

- [x] 5.1 Apply the delta to `docs/specs/categories/spec.md` and move this folder to `docs/changes/archive/<YYYY-MM-DD>-long-category-name-phone/` (A4).
- [x] 5.2 The `Knowledge delta:` line for the PR body (A6): `none`, unless the work changed a living doc.
- [x] 5.3 `pnpm gates` green in the last commit of the branch (A5).
