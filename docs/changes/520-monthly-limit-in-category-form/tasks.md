# Tasks

Story: #520

## Proof of each behaviour

- `form` is `packages/features/src/categories-manage/ui/CategoryForm.test.tsx`. The limit gets its own file, `CategoryForm.monthly-limit.test.tsx`, when the lint rules on the size of a file ask for it.
- `limit model` is the new `packages/features/src/categories-manage/model/monthly-limit.test.ts`.
- `schema` is `packages/features/src/categories-manage/model/category-form-schema.test.ts`.
- `actions` is `packages/features/src/categories-manage/api/category-actions.test.ts`.
- `loaders` is `packages/app-shell/src/page-loaders/load-category-{new,edit}-page.test.ts`.
- `screens` is `packages/surfaces/src/categories/ui/Category{New,Edit}Screen.test.tsx`.
- `e2e` is the new `apps/e2e/src/specs/category-monthly-limit.spec.ts`, in the real app with the real API.

| Item | Proof |
|---|---|
| B1 | `form`: a new category has an empty field with UAH, a stored one has its amount; `loaders` and `screens`: the default currency of the profile reaches the form; `e2e` |
| B2 | `form`: the help text names UAH; with a stored limit in another currency it names that one until the amount changes |
| B3 | `form`: an amount is sent with the default currency, a cleared field sends `null`, an empty field of a category without a limit sends no limit; `actions`: the request of each case; `e2e` |
| B4 | `schema`: comma, point, `0`, `-1`, `1.234`, `1000000000000`, `999999999999.99`; `form`: the message at the field, no call of the action |
| B5 | `form`: income, a chosen parent, the return with the kept value, and a wrong amount in the hidden field that does not stop the save |
| B6 | `form`: the warning comes and goes, an unlimited category has none, a subcategory without its parent gets an empty field; `e2e`: the limit is gone after the save, and one save moves the subcategory up with a new limit |
| B7 | `limit model` and `form`: the named currency for the unchanged, the changed, the cleared and the typed-back amount; the notice; a rename sends no limit; `e2e` |
| B8 | `form`: the field is disabled and the text is shown; a rename sends no limit, with and without a stored one |
| B9 | `actions`: the reason becomes the code, another refusal keeps `UNPROCESSABLE_ENTITY`; `form`: the message, the typed values stay, no navigation; `e2e` |
| A2 | `e2e` |
| A3 | `form` (the input of the action) and `actions` (the request has no key `monthlyLimit`) |
| A4 | `limit model` and `form` |
| A5 | `form` and `actions`: the input and the request; `e2e`: the stored result |
| A6 | `schema` and `actions`: the amount is a string in every step; `pnpm type-check` |
| A7 | `form`: the accessible description of the field holds the help text and the error, and the warning has the role `alert` |
| A8 | CI job `i18n-parity` |
| A9 | the new `apps/storybook/src/stories/CategoryForm.stories.tsx`; visual QA (`docs/ai/knowledge/visual-qa.md`) |
| A10 | `pnpm gates` |

## Decisions

- **The form decides what changed, and the action gets only the change.** The field is a text, `monthlyLimit: string`. The input of both actions has `monthlyLimit?: { amount, currency } | null`, with the meaning of the API: no key keeps the limit, `null` removes it. So the form values and the input of the actions are two types with two schemas that share the name, the type and the parent.
- **The currency is the one the form was opened with.** The action does not read the profile again. Otherwise an amount typed as UAH would be stored as USD, and the refusal of behaviour 9 could never happen.
- **A change is found on the normalized amount, and only for a valid text.** `normalizeAmount` cuts after two decimals, so `"5000.001"` would be equal to `"5000.00"`. A text that breaks the amount rule is a change, for the named currency too. When the stored currency is the default one, an unchanged amount is also not sent.
- **A hidden or disabled field is not validated and not sent.** The value stays in the form while the field is hidden (behaviour 5). With a parent the update holds no limit: the API removes the stored one with the move.
- **The notice about another currency stays as long as the stored currency is not the default one**, also after a change of the amount. It stays true, and the layout does not jump while the person types.
- **Without a default currency** the text about the settings is shown. The text about which expenses count is shown there only for a stored limit, and names its currency. There is no notice, because there is no currency for a changed amount.
- **The press on the save button does not take the focus** (`onMouseDown` with `preventDefault`, as in `TransactionForm`). The form validates on blur: a message under the new field would come or go during the press, the button would move and the click would be lost.

## Implementation

Each step starts with its failing test.

- [ ] 1. `model/category-form-schema.ts`: the text `monthlyLimit` with the rule of `transaction-form-schema.ts` (trim, `replaceDecimalComma`, `POSITIVE_AMOUNT_PATTERN`); an empty text is valid. The rule applies only to an expense without a parent. An empty name and a wrong limit are both named after one submit. Add the schema of the action input next to it: the amount with the same rule and `normalizeAmount`, the currency from `CURRENCY_CODE_LIST`, `null` or no key. Tests: `schema`.
- [ ] 2. `model/monthly-limit.ts`, pure functions: is the amount changed against the stored limit; which currency is named; what is sent (`undefined`, `null` or the limit). Tests: `"5000"`, `"05000"` and `"5000,0"` over `"5000.00"` are no change; `"5000.001"`, `"abc"` and `""` are one; an empty field without a stored limit sends nothing; nothing is sent for income, with a parent or without a default currency.
- [ ] 3. Actions: create sends `monthlyLimit` only when there is a limit, never `null`, which the API refuses there. Update sends the limit or `null`, and no key when the input has none. Both answer with the new `model/category-form-state.ts` (as `delete-category-state.ts`): `LIMIT_CURRENCY_NOT_DEFAULT` from `parseRefusalReason` with `CATEGORY_MONTHLY_LIMIT_REFUSAL_REASON`, every other refusal as today. Update the types in `packages/app-shell/src/server-actions/categories-manage.ts`. Tests: `actions`, with `parentId: null` and the limit in one request.
- [ ] 4. Pass `defaultCurrency` down: `loadCategoryNewPage` and `loadCategoryEditPage` return it from the profile (`null` when it is missing), then the two pages of `apps/money-tracker/src/app/[locale]/categories/`, the two screens, and the prop of `CategoryForm` (`string | null`, narrowed with `checkIsCurrencyCode`). Tests: `loaders`, `screens`.
- [ ] 5. Messages in `apps/money-tracker/messages/{en,uk}/categories-manage.json`: the label ("Monthly limit", "Місячний ліміт"), the help text, the notice about another currency, the text about the settings, the warning, the error of the amount and `LIMIT_CURRENCY_NOT_DEFAULT` under `form.errors`. The error of the amount names all three rules, with the largest amount. Add them to the `TestMessages` of the slice, and to the one of `packages/surfaces/src/categories/` where its tests render them.
- [ ] 6. The field in a private file of `ui/category-form/`, after the parent: `Input` with `inputMode="decimal"` and the named currency as `startAdornment`, a real label, and `aria-describedby` with the ids of the help text, the notice or the text about the settings, and the error. Without a default currency use the attribute `disabled` of the input, not the option of `register`, which empties the value. Tests: B1 to B4, B7, B8, A7.
- [ ] 7. The field is not rendered for income and with a parent, and its value stays. With a stored limit and a chosen parent an `Alert` (its role is `alert`) stands in its place. Tests: B5, B6.
- [ ] 8. The message of behaviour 9 through `ActionErrorMessage`; the one about the parent stays for the other refusals. The save button gets `onMouseDown`. Tests: B9.
- [ ] 9. `CategoryForm.stories.tsx`: a stored limit, the warning (a `play` function chooses a parent), another currency, no default currency.
- [ ] 10. `e2e`, each test with its own account. After a `goto` of a stored category wait for the saved values before `fill()`.
  - Create with a limit, open and find it, change it, open and find the new one, clear it, open and find the field empty (A2).
  - A category with a limit gets a parent: the warning, the save, then the field is empty once the parent is removed; type a limit, save once, and find a main category with this limit (B6, A5).
  - The form stays open while another page changes the default currency in the settings: the save of a new limit is refused with the message and the typed values stay. After a reload the form of a category with a limit in the old currency names it; a rename keeps the amount and the currency (B7, B9).
  - A wrong amount and one press with `clickWithPressTime` show the message; after the correction one press saves.
- [ ] 11. Visual QA of the form in both themes, on a wide screen and on a phone, also in Ukrainian. The form is on no screen of the visual baselines.
- [ ] 12. Living docs: the entry `categories-manage/` in `packages/features/AGENTS.md` (the prop `defaultCurrency`, the change that the form sends, the reason as a code, the press on the save button).
- [ ] 13. Archive the change folder (`docs/sdd/spec.md` §9.3).
- [ ] 14. `pnpm gates`.
