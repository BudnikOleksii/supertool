# A person sets a monthly limit in the form of a category

Depends on: 01-limit-in-the-api

## What

The form of a main expense category gets the optional field "Monthly limit" ("Місячний ліміт" in Ukrainian). A person sets, changes and removes the limit there. The form says which expenses count, and warns when a save would remove the limit.

## Behaviour

1. The form of a new and of an existing expense category without a parent shows the field "Monthly limit" with the default currency of the user. A new category starts with an empty field, an existing one with its stored limit.
2. Next to the field a text says that only expenses in the currency of the limit count, and names that currency: the one in which a save would leave the limit. This is the default currency, except while a stored limit in another currency is unchanged (behaviour 7).
3. When the user saves a valid amount, the category has this limit in the default currency. When the user clears the field and saves, the limit is removed. An empty field never stops a save.
4. The field accepts a comma or a point as the decimal mark. An amount that is not more than zero, has more than two decimals or is above 999,999,999,999.99 is explained at the field, and no request is sent.
5. For the type "Income" and while a parent is chosen, the field is not shown and no limit is set. When the user returns to an expense without a parent before the save, the field is there again with the value it had.
6. When the user chooses a parent for a category with a stored limit, the form warns before the save that the limit will be removed. The warning goes away when the parent is removed. After the save the limit is gone. When the user removes the parent of a subcategory, the field appears empty, and one save moves the category to the top level and sets the limit typed there.
7. When the stored limit has another currency than the default one, the form shows the amount with its own currency, and says that a changed amount will be saved in the default currency. Once the amount is changed, the field and the text of behaviour 2 name the default currency; with the stored amount typed back, they name the stored one again. A save that leaves the amount as it is, for example a rename, keeps the limit and its currency.
8. Without a default currency the field cannot be filled in, and a text says to choose a default currency in the settings. The rest of the form works, and a save keeps a stored limit.
9. When the default currency changed after the form was opened and the API refuses the limit, the form says that the currency has changed and the page has to be reloaded. The typed values stay and nothing is saved.

## Acceptance criteria

1. Each behaviour has a test.
2. An e2e test creates an expense category with a limit, opens it and finds the limit, changes it, clears it, and finds the field empty.
3. A test renames a category with a limit in another currency and shows that the request does not change the limit.
4. A test shows that "5000" typed over a stored "5000.00" does not count as a change.
5. A test opens a subcategory, removes its parent, types a limit and saves once: the request holds `parentId: null` and the limit, and the category is a main one with this limit.
6. The amount stays a string from the field to the request.
7. The field has a label. Its error and its help text are its description for assistive technology, and the warning of behaviour 6 is announced when it appears.
8. Every new text is in `messages/en` and `messages/uk`.
9. The stories in Storybook show the field with a limit, with the warning and with another currency. The form was looked at in both themes, on a wide screen and on a phone.
10. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- What is left of the limit: story `03-left-in-the-view-by-category`.
- The limit in the list of categories, and limits for subcategories or income: not planned.

## Notes

- Capability: `docs/specs/categories/spec.md`.
- No risky path of `afk.config.json` is touched.
- The form does not know the default currency today. `requireOnboardedProfile` in the page loaders `load-category-new-page.ts` and `load-category-edit-page.ts` returns the profile that holds it.
- The schema of the amount in `packages/features/src/transaction-form/model/transaction-form-schema.ts` shows the comma, the pattern and `normalizeAmount`. A feature slice does not import another one.
- A second pick of the chosen parent in the `Combobox` clears it, and the update action then sends `parentId: null`.
- Trap: the form shows "This parent category cannot be used…" for every `UNPROCESSABLE_ENTITY`. Behaviour 9 needs the reason that the API puts in `details.reason`.
- The onboarding asks for a default currency, so behaviour 8 is rare.
