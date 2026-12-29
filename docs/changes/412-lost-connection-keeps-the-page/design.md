# Design

"Rule" is a recurring transaction. "Partial result" is an answer in which some rows were deleted and some no longer existed.

## 1. A catch must let the redirects of Next.js through

An action of the server that redirects does not resolve in the browser. Next.js 16.5 rejects its promise with a redirect error, which `RedirectBoundary` handles (`server-action-reducer.js`). Pause, resume and delete of a rule redirect when the list has to show another page (`show-list-after-change.ts`), and every read inside an action redirects to sign-in when the session has ended (`toReadFailure`).

So a catch that turns every rejection into an error message would show "Something went wrong" after a change that succeeded. Each new catch calls `unstable_rethrow(error)` of `next/navigation` first, as `use-delete-account.ts` does, and only then answers `{ status: 'error', code: UNKNOWN_ERROR_CODE }`. It covers the call of the action and nothing after it, so a defect in the handling of the answer is not hidden.

- `bulk-delete`: one catch in the shared `use-bulk-delete.ts`, around `requestDelete`. The catch in `RecurringBulkDeleteProvider`, which has no rethrow, goes away.
- `recurring-transaction-manage`: one private helper for `use-status-change.ts` and `use-delete-recurring-transaction.ts`.

## 2. The partial result of transactions survives as the one of rules does

The message is state of `BulkDeleteProvider`, inside the list. It is lost in both cases of behaviour 2:

- the list is empty: the server renders the empty text in the place of the provider;
- the page is empty: the render after `revalidatePath` redirects to the last page, and a redirect remounts the page.

This is the problem that #377 solved, and the same solution applies to both screens of transactions:

| Part | Change |
|---|---|
| `RecurringBulkDeleteNotice` and its context | become `BulkDeleteNotice` and `BulkDeleteNoticeContext`, with the prop `itemKind` for the texts; the three screens use them around their `Suspense` boundary |
| `BulkDeleteView` | also has the place in the list: `period`, `page`, `locale`, and for `byDate` the optional `type`, `categoryId` and `search` |
| `createBulkDeleteTransactionsAction` | in a success also returns `page`, the page to show. The same page: `revalidatePath` as today. Another page: no `revalidatePath`, because the render of the empty page would redirect. No row deleted: no read, no revalidation, the current page |
| `BulkDeleteProvider` | opens another page with `router.replace`, the other search params as they are, and `router.refresh()`, as `RecurringBulkDeleteProvider` does. What both need is one shared piece; a private hook must not call the router (`slice-boundaries/hook-reactions`) |

The page is counted with the filters of the list. `transaction-delete` already does this in `redirect-after-transaction-delete.ts`; the count moves to the entity `transaction` as `api/find-nearest-transaction-page.ts`, which takes `dateFrom` and `dateTo` because entities do not import each other. When the rows cannot be counted it answers page 1, as the living spec says for a delete, so `transaction-delete` does not change its behaviour.

The `key` of the notice removes an old message when the view changes, but not when only the page does: on the list by date `buildTransactionsSuspenseKey` with the page set to the first one, inside a category the category and the month.

Rejected: keeping the message in the address or in storage. It would come back on a reload.

## 3. The focus hook moves to `lib`

`bulk-delete` needs `use-focus-after-pending.ts` of `recurring-transaction-manage`, and a feature never imports another one. The hook knows nothing of the domain and needs only React, so it moves to `packages/shared/lib/src/focus-after-pending/`.
