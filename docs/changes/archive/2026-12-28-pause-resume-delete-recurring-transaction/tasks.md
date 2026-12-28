# Tasks

Story: #376

Write each test before its code, run it, and keep the failure for the PR body. "Rule" is a recurring transaction. The decisions are in `design.md`. The model of the slice is `packages/features/src/transaction-delete/`.

Files that change:

- `packages/shared/core/src/ports/backend-api.ts`; `packages/adapters/backend-api/src/create-recurring-transactions-api.ts`; `packages/port-fakes/src/create-fake-backend-api.ts`
- `packages/shared/config/src/i18n/i18n-namespace.ts`
- `packages/entities/src/recurring-transaction/api/find-recurring-transaction-page.ts` (new)
- `packages/features/src/recurring-transaction-form/api/redirect-to-saved-recurring-transaction/`
- `packages/features/src/recurring-transaction-manage/` (new), with its own `ui/test-support/TestMessages.tsx`
- `packages/features/src/recurring-transactions-list/ui/`: `RecurringTransactionListServer`, `RecurringTransactionCard` and its styles, new `recurring-transaction-list-slots.ts`
- `packages/surfaces/src/recurring-transactions/ui/`: `RecurringTransactionsScreen.tsx`, `test-support/messages.ts` (the new namespace)
- `packages/app-shell/src/server-actions/recurring-transaction-manage.ts` (new)
- `apps/money-tracker/`: `src/app/[locale]/transactions/recurring/page.tsx`, the namespace map, `messages/{en,uk}/recurring-transaction-manage.json` (new)
- `apps/e2e/src/specs/`: `recurring-transaction-actions.spec.ts` (new), `recurring-transactions.spec.ts`
- docs: see section 7

No change of the API or of the generated client, no new dependency.

## Proof of each behaviour

`actions` is `ui/RecurringTransactionRowActions.test.tsx`; `pause`, `resume` and `delete` are `api/create-{pause,resume,delete}-recurring-transaction-action.test.ts`, all in `packages/features/src/recurring-transaction-manage/`. `row` is `RecurringTransactionCard.test.tsx` of `recurring-transactions-list`. `screen` is `RecurringTransactionsScreen.test.tsx`. `e2e` is `apps/e2e/src/specs/recurring-transaction-actions.spec.ts`.

| Behaviour | Proof | Steps |
|---|---|---|
| B1 | `actions` (the buttons of each status); `row` ("Edit" of every status); `screen` (both in one row) | 4.1, 5.1, 5.2 |
| B2 | `pause` and `resume` (the place of the list, with and without a filter); `e2e` (the visible row after "Resume" and after "Pause", without a reload, and the row that leaves a filtered list) | 3.1, 3.2, 6.1 |
| B3 | `actions` (disabled button, message, link to sign-in, the old message goes away); `pause` and `resume` (a failure refreshes nothing); `e2e` (the row after a failure) | 3.1, 3.2, 4.2, 6.2 |
| B4 | `actions` (the text of the dialog, "Cancel"); `e2e` | 4.3, 6.1 |
| B5 | `delete` (the filter, a page that still has rows, the last page); `e2e` (the rule is gone from a filtered list, the filter stays) | 3.3, 6.1 |
| B6 | `actions` (Escape and "Cancel" while it runs, the message, the link to sign-in, both ways the message goes away) | 4.4 |
| B7 | `actions` (`NOT_FOUND` for each of the three); `e2e` (a rule deleted in another tab) | 4.2, 4.4, 6.2 |

Acceptance criteria with a proof of their own: A1 and A2 are 6.1; A3 is the CI job `i18n-parity`; A4 is 6.1 (the keyboard), 6.2 and 6.3 (the phone), and the visual QA of 6.5; A5 is 7.4.

## 1. The port and the texts

- [x] 1.1 `create-backend-api.test.ts`: `recurringTransactions.pause` and `resume` send `POST …/:id/pause` and `…/:id/resume` and return the rule, `remove` sends `DELETE …/:id`; a 409 arrives as an `AppError` with the code `CONFLICT`. Then add the three methods to the port, the adapter and the fake.
- [x] 1.2 Register the namespace `recurringTransactionManage` (`recurring-transaction-manage.json`) in both places, add the texts of the table below in both locales, and rebuild `core` and `config`.

| Key | en | uk |
|---|---|---|
| `actions.pause` | Pause | Призупинити |
| `actions.resume` | Resume | Відновити |
| `actions.delete` | Delete | Видалити |
| `dialog.title` | Delete recurring transaction? | Видалити регулярну транзакцію? |
| `dialog.description` | Amount: {amount}, repeats {interval}. The transactions already created stay. This action cannot be undone. | Сума: {amount}, повторюється {interval}. Уже створені транзакції залишаться. Цю дію не можна скасувати. |
| `dialog.confirm` | Delete | Видалити |
| `dialog.cancel` | Cancel | Скасувати |
| `errors.NOT_FOUND` | This recurring transaction no longer exists. | Цієї регулярної транзакції більше не існує. |
| `errors.CONFLICT` | This recurring transaction is already finished. | Ця регулярна транзакція вже завершена. |
| `errors.UNKNOWN` | Something went wrong. Please try again. | the text of `errors.UNKNOWN` in `uk/transaction-delete.json` |

## 2. The page of a rule

- [x] 2.1 `find-recurring-transaction-page.test.ts` in the entity: the first, a later and the last page, with and without a status; `null` when no page holds the rule and when a read fails. Move the search out of `redirect-to-saved-recurring-transaction` (`design.md` §3). The tests of the form slice stay unchanged and green.

## 3. The slice `recurring-transaction-manage`: `api`

Each action takes `{ id, status, page, locale }`, where `status` and `page` are the ones of the list. The three share one private helper for the place of the list (`design.md` §2).

- [x] 3.1 `pause`:
  - it calls the port with the id and revalidates `/transactions/recurring` and `/transactions`;
  - without a filter, the rule still on the current page: `success` and no redirect;
  - without a filter, the rule now on page 2: a redirect to page 2;
  - filter `active`: the rule is hidden; `success` while the current page has rows, a redirect to the last page with the filter when it has none, and `success` on page 1 when nothing is left;
  - filter `active`, the answer is a finished rule: the same as hidden;
  - the read of the list fails after the pause: `success` and no redirect;
  - `NOT_FOUND`, `CONFLICT`, `UNAUTHORIZED` and an unknown error come back as an error state, with no read, no revalidation and no redirect.
- [x] 3.2 `resume`: the same cases, with the filter `paused` as the one that hides the rule.
- [x] 3.3 `delete`: the same place as for a hidden rule, with and without a filter, page 2 of 2 that loses its only row included; the same failures.

## 4. The slice `recurring-transaction-manage`: `ui`

The test messages of the slice are in `ui/test-support/TestMessages.tsx`, as in `recurring-transaction-form`. Icon buttons with an accessible name, as in `TransactionRowActions`. They are always visible, not only on hover. The hooks with the pending and error state are private to `ui/recurring-transaction-row-actions/`. Hold a request pending with `prepareDeferred`.

- [x] 4.1 An active rule has "Pause" and no "Resume", a paused one "Resume" and no "Pause", a finished one neither; each has "Delete".
- [x] 4.2 Pause and resume: the action gets the id, the filter, the page and the locale; the button is disabled while it runs; `NOT_FOUND`, `CONFLICT` and an unknown error show their text, `UNAUTHORIZED` the link to sign-in; the button is enabled again after a failure; the next press removes the old message before the answer comes.
- [x] 4.3 The dialog names the amount and the interval and says that the created transactions stay. "Cancel" closes it and calls no action.
- [x] 4.4 The delete: the action gets the same input; while it runs, both buttons are disabled and Escape does not close the dialog; it closes after a success. After a failure it stays open with the text of `NOT_FOUND` or of an unknown error, or with the link to sign-in. The message goes away on the next confirm, before the answer, and when the dialog is opened again.

## 5. The row, the screen and the page

- [x] 5.1 `row`: the slot gets the id, the status, the amount with its currency and the interval in words. "Edit" stays for every status. The card wraps, so that a message gets a line of its own (`design.md` §4). `RecurringTransactionListServer` passes the slot on.
- [x] 5.2 `screen` (add `recurringTransactionManage` to `ui/test-support/messages.ts`): a row has "Edit", "Pause" and "Delete", and a press on "Pause" calls the action with the filter and the page of the list.
- [x] 5.3 `server-actions/recurring-transaction-manage.ts` with its test (the ports of the request reach all three actions). The page passes the three actions to the screen.

## 6. The browser

- [x] 6.1 `e2e` with `accountTest`; create the category and a monthly rule from today through the pages, as `recurring-transaction-form.spec.ts` does, and move the shared steps to `apps/e2e/src/support/`. Then, in this order:
  1. On `?status=active` press "Pause": the address stays and the page says that no recurring transaction has this status.
  2. Open the list without a filter: the row shows "Paused", no "Next date" and "Resume". Press "Resume" with the keyboard: the same row shows "Active", the next date it had before the pause, and "Pause".
  3. Press "Pause" in this list: the same row shows "Paused", no "Next date" and "Resume". From the press of "Resume" in step 2 to these checks there is no `goto` and no reload.
  4. On `?status=paused`, with the keyboard alone, open the dialog; it names the amount and "monthly"; "Cancel" keeps the row; open it again and confirm. The row is gone, the address stays, and the page says that no recurring transaction has this status.
  5. The list without a filter says that there are no recurring transactions. `/transactions?period=<month of the start date>` still has the transaction of today.
- [x] 6.2 `e2e` with `PHONE_VIEWPORT`: a second tab of the same context deletes the rule. In the first tab "Pause" shows that the rule no longer exists, the row still shows "Active" and the same "Next date" text as before the press, the message is inside the row and the page has no sideways overflow. "Delete" shows the same message in the dialog, which stays open.
- [x] 6.3 `recurring-transactions.spec.ts`: add the buttons "Pause" and "Delete" to the phone test of the first row, in both locales. The operator is read-only, so press none of them.
- [x] 6.4 Run the three specs of the recurring transactions with `--build`. No screen of the visual baselines changes.
- [x] 6.5 Visual QA (`docs/ai/knowledge/visual-qa.md`): both themes, phone and desktop, for a row of each status, the message in a row, the dialog and its message; and pause, resume and delete with the keyboard alone, the focus included.

## 7. Documents and gates

- [x] 7.1 `docs/architecture/target-architecture.md`: §4 the feature `recurring-transaction-manage`, the slot of `recurring-transactions-list`, the search that the entity `recurring-transaction` got and its new user; the three methods of `RecurringTransactionsApi`; §15 the row `recurring-transactions`. `packages/{entities,features,surfaces,app-shell}/AGENTS.md`: their lists of slices and server actions.
- [x] 7.2 `pnpm turbo run test --filter=@supertool/entities --filter=@supertool/features --filter=@supertool/surfaces --filter=@supertool/app-shell --filter=@supertool/adapter-backend-api --filter=@supertool/money-tracker --force`.
- [x] 7.3 Apply the delta to `docs/specs/recurring-transactions/spec.md`, and let its Purpose say that the user also pauses, resumes and deletes rules from the list. Move this folder to the archive.
- [x] 7.4 `pnpm gates` is green on the last commit.
