# A user opens the form of a new transaction from the dashboard

## What

The header of the dashboard gets the button "Add transaction", which opens the existing form of a new transaction. Today a user has to go through the menu and the list of transactions first. The form itself does not change.

## Behaviour

1. The header of the dashboard shows a button with the text "Add transaction" ("Додати транзакцію" in Ukrainian). It is there for every period and type, also while the cards load, when they are empty and when their reads fail.
2. When the user activates the button, the page `/transactions/new` opens in the current language, without query parameters.
3. The form starts as an expense of today in the default currency of the user, whatever period or type the dashboard shows.
4. When the user chooses "Cancel" in the form that was opened from the dashboard, the list of transactions opens as it does from the menu.
5. When the user saves the transaction, the list opens on the month of the saved transaction.
6. On a screen at least 360 pixels wide, at the normal text size, the button stands in one line with the title: the title at the start, the button at the end. On a narrower screen or with enlarged text the button may move below the title; nothing is cut off, and the header does not make the page scroll sideways.

## Acceptance criteria

1. Each behaviour has a test. Behaviours 3 to 5 exist today; an existing test that covers one of them counts.
2. An e2e test opens the form from the dashboard with one click on the button.
3. An e2e test at a width of 360 pixels finds the title and the button in one line, in English and in Ukrainian.
4. The button is a link for assistive technology, is reached with the keyboard and shows a visible focus.
5. The text exists in English and Ukrainian.
6. The four baselines of the dashboard (light and dark, desktop and mobile) show the button, and no other baseline changes.
7. The code of the transaction form is unchanged.
8. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- A floating button on other pages, a quick form on the dashboard, and a return to the dashboard after "Cancel" or a save: not planned.

## Notes

- Capability: `docs/specs/dashboard/spec.md`.
- No risky path is touched.
- The screen is `packages/surfaces/src/dashboard/ui/DashboardScreen.tsx`. Its header is a column on a phone (`DashboardScreen.module.scss`), so the layout changes there.
- `packages/surfaces/src/transactions/ui/TransactionsScreen.tsx` has the same button on the list. The dashboard reads its text from its own namespace, `dashboard-surface.json`.
- The operator of the e2e suite is read-only: a test that saves a transaction uses its own account (`apps/e2e/AGENTS.md`).
