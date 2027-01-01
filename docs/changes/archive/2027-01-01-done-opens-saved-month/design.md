# Design

## "Done" is a button with an action, "Cancel" stays a link

The page of the transaction is found by reading the list, so it must not be looked for after every save. "Done" therefore has no address before it is pressed: it is a `Button` (`type="button"`, variant `outline`, the same `onMouseDown` as the other actions) that calls a new server action, and the action redirects. "Cancel" stays the link to `listQuery`. The focus is in the amount when one replaces the other, so no focus is lost.

The action is `createOpenSavedTransactionAction` in `api/create-open-saved-transaction-action.ts`. Its input is `{ transaction: { id, date, type }, view, listPeriod, locale }`, and all it does is call `redirectToSavedTransaction`, which the create and update actions call already. So behaviours 3 to 6, and "All months", have one implementation. An ended session leads to sign-in there, because the read of the list does that.

`SavedTransaction` in `model/transaction-form-state.ts` gets `id` and `type` from the answer of the API. `stayInForm` still reads no page of the list.

## The address of the first page has one home

When the action itself gets no answer, the browser has to open the first page of the month (behaviour 5). The query of the redirect moves out of `redirect-to-saved-transaction.ts` into `model/build-saved-transaction-query.ts` (`date`, `listPeriod`, `view`, `page`), without `server-only`. The redirect uses it with the page it found, the browser with `FIRST_PAGE` and `router.push` (in `TransactionForm.tsx`, because a hook does not navigate: `slice-boundaries/hook-reactions`). `requestAction` lets the redirect through and turns a lost request into an error state, so any returned state means "open the first page".

## Saves and "Done" share one queue

`useActionState` in `use-transaction-save.ts` runs its actions one after the other and gives each the state before it. Its state becomes `{ result, lastSaved }`:

- a save returns its `result`, and as `lastSaved` the new transaction when the result is `saved`, otherwise the one from before;
- "Done" reads `lastSaved` from the previous state, calls the action, and returns the previous state unchanged. The same `result` object means that the form is not emptied again and a message does not come back.

So "Done" pressed while a save runs waits for it and then leads to the right transaction, without a second copy of "the last saved one" in a ref. The button is called "Done" when `lastSaved` is not null. `useDismissibleState` and `useNextTransaction` get `result`, not the whole state.

The ref that drops a second save does not block "Done". "Done" has its own ref, set on the press and cleared when its request ends: a second press is dropped, and so is a save that starts after the press. "Done" is not disabled while it runs: a disabled button loses the focus.
