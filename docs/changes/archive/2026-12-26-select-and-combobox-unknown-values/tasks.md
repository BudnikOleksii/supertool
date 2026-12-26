# Tasks

Story: #325

Read `design.md` first. Files that change:

- `packages/shared/ui/src/select/{Select.tsx,Select.module.scss,Select.test.tsx}`
- `packages/shared/ui/src/combobox/`: `Combobox.tsx`, `Combobox.module.scss`, `Combobox.test.tsx` and the `use-combobox-*.ts` hooks that the opening and closing touch
- `apps/storybook/src/stories/{Select,Combobox}.stories.tsx`
- `packages/features/src/categories-manage/ui/`: `CategoryForm.tsx`, `category-list/DeleteCategoryDialog.tsx`, their tests, `test-support/TestMessages.tsx`
- `apps/money-tracker/messages/{en,uk}/categories-manage.json`
- tests only: `packages/features/src/{transaction-form/ui/TransactionForm,profile/ui/ProfileForm}.test.tsx`, `apps/e2e/src/support/account.ts`, `apps/e2e/src/specs/onboarding.spec.ts`
- `packages/shared/ui/AGENTS.md`, `docs/modernization/tasks/DEBT-06-design-system-a11y.md`, `docs/specs/{categories,transactions,settings,onboarding}/spec.md`, and this folder

## Proof of each behaviour

| Behaviour | Test file | Steps | Mark |
| --- | --- | --- | --- |
| B1 | `packages/shared/ui/src/select/Select.test.tsx`; `Select.stories.tsx` for axe | 2.1, 2.5 | fails on `main` |
| B2, `Select` | `Select.test.tsx`; `Select.stories.tsx` for the look | 2.2, 2.3, 2.5 | fails on `main` |
| B2, `Combobox` | `packages/shared/ui/src/combobox/Combobox.test.tsx`; `CategoryForm.test.tsx` and `DeleteCategoryDialog.test.tsx` for the two places a user can reach; `Combobox.stories.tsx` for the look | 3.1, 3.7, 4.2, 4.3 | fails on `main` |
| B3 | `apps/storybook/src/stories/Select.stories.tsx`, story `LongOptions` with measurements in `play` | 2.4 | fails on `main` |
| B4 | `Combobox.test.tsx` | 3.2 | fails on `main` |
| B5 | `Combobox.test.tsx`; `Combobox.stories.tsx` and `apps/e2e/src/specs/onboarding.spec.ts` for the real keys | 3.3, 3.5, 3.7, 5.3 | fails on `main`; the click without a highlight is a guard |
| B6 | `Combobox.test.tsx` | 1.2; 3.4 and 3.5 for the focus and a held key after a keyboard opening | regression guard |

B3 is layout, and no `Select` of the app can hold a long option, so an e2e spec cannot reach it. The story runs in the Chromium of the CI job `storybook`, measures the boxes, and counts as a test (`docs/sdd/spec.md` §3.4).

Existing guards of B6 in `Combobox.test.tsx`: typing "filters the options by the search query when open"; ArrowDown and Enter "supports keyboard navigation and selection"; an empty result "ignores arrow navigation when the filtered list is empty"; Escape and the focus "closes on Escape and returns focus to the trigger"; Tab "keeps Tab inside the open popup"; "closes on an outside press without moving focus back to the trigger".

## 1. Guards of today's behaviour, before the code changes (B6)

- [x] 1.1 In `Combobox.test.tsx`, find the search input by its label and element (for example `getByLabelText('Search options', { selector: 'input' })`) in one helper instead of by the role `combobox`. All tests stay green on the unchanged component.
- [x] 1.2 Add the missing guards, green on the unchanged component: ArrowUp goes from the first option to the last one, and ArrowDown from the last to the first; Home and End; typing removes the highlight; the focus is on the trigger after Enter has picked an option. Read the highlight through `aria-activedescendant` of the input and the id of the option.

## 2. `Select` (B1, B2, B3)

- [x] 2.1 Test and code (B1): without options the open popup shows `emptyMessage`; the listbox has no option and is described by the text. With options the text is absent.
- [x] 2.2 Tests and code (B2): a value outside the options shows `unknownValueLabel` and not the raw value; an empty value shows `placeholder` and not the unknown text; no option has `aria-selected="true"`; the unknown state has a marker of its own that the placeholder does not have (`data-unknown` on the trigger). Opening and closing with Escape does not call `onValueChange`; a pick does, with the new value.
- [x] 2.3 Tests and code (B2): with the popup open, a new `optionList` without the chosen option (chosen after the first render, so that it is not the initial value) never calls `onValueChange` and leads to the unknown state. The typeahead on the closed trigger still picks, from a known and from an unknown value (`design.md` 1).
- [x] 2.4 Story `LongOptions` and styles (B3): in a narrow box, open, two options that share a long beginning and one long word without spaces, the first one chosen. `play` asserts for each option that the text stays inside its row and clear of the check mark, that the row stays inside the popup and the popup inside the window, and that a long row is higher than a short one; and that the value in the trigger is cut (`scrollWidth` above `clientWidth`, `text-overflow: ellipsis`), does not reach the arrow, and leaves the trigger 40px high. Keep its failure on the old styles for the PR body.
- [x] 2.5 Stories `Empty` (open), `UnknownValue` and `Placeholder`. `UnknownValue` renders a control with an unknown value next to an empty one, and `play` compares their computed styles: the unknown text is italic and the placeholder is not, and their colours differ. The accessibility check passes without a rule turned off: a probe showed that an open `Select` of Base UI, with and without options, does not trip `aria-hidden-focus`.

## 3. `Combobox` (B2, B4, B5)

- [x] 3.1 Tests and code (B2): a value outside the options shows `unknownValueLabel` in the trigger and in its accessible name, with the `data-unknown` marker and without the placeholder style; an empty and an undefined value show the placeholder; opening and closing does not call `onValueChange`; a pick does.
- [x] 3.2 Tests and code (B4): closed and open, `getAllByRole('combobox')` finds one element, the trigger. Its name is the label of the chosen option, and `aria-expanded` follows the popup. The input has the role `searchbox`, its name, `aria-controls`, `aria-autocomplete` and `aria-activedescendant`, and no `aria-expanded`. Adapt the locators of the existing test "opens a labelled popup and focuses the search input", not what it asserts.
- [x] 3.3 Tests and code (B5): for each of ArrowDown, Enter and Space on the closed trigger, the chosen option is highlighted, and the first one with no value and with an unknown one; nothing is highlighted in an empty list; `onValueChange` is not called; a disabled trigger does not open. Guard: a click opens without a highlight. Test: open with ArrowDown, close with Escape, click: no highlight and an empty search.
- [x] 3.4 Test and code (B6, `design.md` 4, "The return of the focus"): open with a click, close with an outside press, focus the trigger, open with ArrowDown, pick with Enter; the focus is on the trigger. The same sequence with Escape instead of the pick. Every opening and closing goes through the one function that owns the flag.
- [x] 3.5 Tests and code (B5, B6, `design.md` 4, "A held key"): open with Enter, then a keydown of Enter with `repeat: true` on the search input: the list stays open and `onValueChange` is not called; a new Enter without `repeat` picks. Open with Space, then a repeated Space on the input: the event is prevented; a Space without `repeat` is not.
- [x] 3.6 In the existing story `Open` of `Combobox.stories.tsx`, find the search input by the role `searchbox`; 3.2 breaks its `combobox` locator.
- [x] 3.7 Stories `UnknownValue`, with the same comparison of computed styles as in 2.5, and `OpenedWithKeyboard` with a long list and a chosen option near its end. `play` presses the real keys, asserts the highlighted option, and asserts that its box is inside the box of the listbox. No accessibility rule is turned off.

## 4. The callers a user can reach (B2)

- [x] 4.1 Add `form.unknownCategoryLabel` to both message files in one commit: "Unknown category" and «Невідома категорія». Add it to `TestMessages.tsx`. Pass it as `unknownValueLabel` to the parent field and to both target fields. The other callers pass nothing new (`design.md` 2).
- [x] 4.2 Test in `CategoryForm.test.tsx`, with an income category added to its list only where the test needs one: choose the parent "Food", change the type to income; the parent field says "Unknown category" and is not the placeholder, and the save sends the parent `food`, as today.
- [x] 4.3 Test in `DeleteCategoryDialog.test.tsx`: choose both targets, render again with a list without them; both fields say "Unknown category" and the confirmation still sends the chosen ids, as today. A field where nothing was chosen shows the placeholder.

## 5. The other callers (B4, B5)

- [x] 5.1 Test in `TransactionForm.test.tsx`: ArrowDown on the currency field with USD opens it with USD highlighted, and the field says that its list is open.
- [x] 5.2 The same in `ProfileForm.test.tsx`, for a profile with a default currency.
- [x] 5.3 `apps/e2e/src/support/account.ts`: the search input is found by the role `searchbox`. Every other `combobox` locator of `apps/e2e/src` names a trigger or a `Select` and stays. New test in `onboarding.spec.ts`: on the currency step, focus the field, open it with ArrowDown, see the first currency highlighted, type "EUR", press ArrowDown and Enter, continue, and see the categories step. Run it: `pnpm --filter @supertool/e2e test:e2e --build src/specs/onboarding.spec.ts`.
- [x] 5.4 Run `src/specs/categories.spec.ts` and `src/specs/visual.spec.ts` in the same way (the settings page shows both controls). No baseline changes; explain in the PR body if one does.

## 6. Visual QA, docs and archive

- [x] 6.1 Visual QA through `docs/ai/knowledge/visual-qa.md`, light and dark, 1440×900 and Pixel 7: the currency of the transaction form, the parent category (also as "Unknown category", in both languages) and the reassign dialog, each closed and open; and the new stories of 2.4, 2.5 and 3.7.
- [x] 6.2 `packages/shared/ui/AGENTS.md`, "Facts that are not obvious": why `Select` gives Base UI `null` for an unknown value, that a caller passes `unknownValueLabel` and `emptyMessage` when a user can reach the state, and that the search input of `Combobox` is a `searchbox`.
- [x] 6.3 The rows 1, 2, 6, 7 and 8 of DEBT-06 say "done in #325" with one line on how.
- [x] 6.4 `pnpm turbo run test --filter=@supertool/ui --filter=@supertool/features --filter=@supertool/storybook --force`, `pnpm i18n:parity` and `pnpm lint:arch`; no limit grows.
- [x] 6.5 Apply the four deltas to the living specs and move this folder to `docs/changes/archive/<YYYY-MM-DD>-select-and-combobox-unknown-values/`.
- [x] 6.6 Notes for the PR body: the failures on `main` of B1 to B5, that B3 is proven by a story, the baselines, and a true `Knowledge delta:` line that names the file of 6.2.
- [x] 6.7 `pnpm gates` is green in the last commit of the branch.
