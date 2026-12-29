# Design

"Rule" is a recurring transaction. "Partial result" is an answer in which some rules were deleted and some no longer existed.

## 1. The slice `bulk-delete` learns a second kind of item

The selection, the cap, the bar, the dialog and its states are the same for both kinds. Only the action, the texts and the way the list is shown afterwards differ. They stay one user scenario, so the slice gets a second public provider and a second action.

Rejected: moving the shared parts down. An entity holds no mutation and no orchestration, and `lib` and `ui` may not know the texts and the limit; the pieces would be spread over three packages for two consumers that one slice can hold.

Shape of `packages/features/src/bulk-delete/`:

| File | Content |
|---|---|
| `ui/BulkDeleteProvider`, `ui/TransactionSelectCheckbox` | public, for both screens of transactions; same props as today. The checkbox also serves the rules: it takes its label from the context |
| `ui/RecurringBulkDeleteProvider` | public, around the rows of the page "Recurring" |
| `ui/RecurringBulkDeleteNotice` | public, around the list with its `Suspense` boundary; it keeps and shows the message (section 2) |
| `ui/bulk-delete-area/` | shared and private: what is in `ui/bulk-delete-provider/` today (`git mv`, with the tests), plus `BulkDeleteArea` (the context, the bar, the dialog) and `BulkDeleteMessage` (the alert) |
| `api/create-bulk-delete-recurring-transactions-action` | the second action |

`useBulkDelete` takes `requestDelete: (idList) => Promise<BulkDeleteResult>` instead of the action and the view, so it knows neither kind. A prop `itemKind` chooses the texts: the rules have a section `recurring` in the namespace `bulkDelete`, and share the other keys (`selectedCount`, `selectAllVisible`, `deselectAllVisible`, `clearSelection`, `deleteSelected`, `confirm`, `cancel`, `errors`). Of these only `errors.NOT_FOUND` names a transaction, and the bulk delete never answers with it: an id that is not found is in the failed list. The existing keys do not move, so the messages in the existing tests stay as they are.

## 2. The message lives above the list

For transactions the message is state of the provider, which is inside the list. That is not enough here. A partial result can take away the last rows:

- the list is empty, and the server renders the text "no rules" in the place of the provider;
- the page is empty, another page is shown, and the `Suspense` boundary has a new key.

In both cases the provider unmounts, and the message of behaviour 5 is lost. So `RecurringBulkDeleteNotice`, a client component, wraps the `Suspense` boundary in `RecurringTransactionsScreen` and hands the functions that show and clear the message down through a strict context, private to the slice. It has the status filter as its `key`, so a change of the filter removes an old message; a change of the page does not.

The message stands between the filter and the list and scrolls into view when it appears (`block: 'nearest'`), because the user may be far down the list.

## 3. Another page is opened by the client, not by a redirect

A redirect loses the message as well. When a server action or the render after `revalidatePath` redirects, Next.js 16.5 remounts the page (`server-action-reducer.js`: "This will effectively reset the state of the component that called the action"; `redirect-boundary.js` does it for a redirect of the render). A `router.replace` that changes only the search params keeps the state of the page (`layout-router.js`).

| After a delete of at least one rule | The action | The browser |
|---|---|---|
| The current page still has rows, or nothing is left on page 1 | `revalidatePath` of `/transactions/recurring` and `/transactions`, `page` is the current one | nothing more |
| The current page has no rows | no `revalidatePath`, because the render of the empty page would redirect; `page` is the last one | `router.replace` with the new page and the other search params as they are, then `router.refresh()`, which drops the cached pages |
| The list cannot be read after the delete | as for the current page; the list corrects a page that is out of range | nothing more |

- Both paths are refreshed because the API creates due transactions before a delete.
- `RecurringBulkDeleteProvider`, a public file, calls the router: a private hook must not (`slice-boundaries/hook-reactions`).
- Without a deleted rule nothing is refreshed until the dialog closes, as for transactions.

The search for the page (`fetchNearestPage` in `recurring-transaction-manage/api/show-list-after-change`) gets a second user in another slice, so it moves to the entity as `api/find-nearest-recurring-transaction-page.ts`, next to `find-recurring-transaction-page.ts`. The behaviour of `recurring-transaction-manage` does not change.

## 4. The limit

`MAX_BULK_DELETE_IDS` (100) is above the 50 rows of a page, so no user reaches it today. The selection and the action still hold it, as for transactions.
