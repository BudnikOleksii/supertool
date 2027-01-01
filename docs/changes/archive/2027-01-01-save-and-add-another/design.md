# Design

## One create action with two ends

The input of the create action gets `afterSave: 'openList' | 'stayInForm'`. With `stayInForm` the action calls `revalidatePath(ROUTES.transactions)` and returns `{ status: 'saved', transaction }` instead of the redirect. It does not look for the page of the row. `transaction` holds only what the message needs, taken from the answer of `transactionsApi.create`: `amountText`, `categoryLabel` and `date`. The action writes the amount with `formatAmount`, because the list is written on the server too: in Ukrainian the browser writes "грн" where the server writes "₴". The date has the same form in both, so the message formats it. The type of the result, the states of `ActionState` plus `saved`, lives in `model/transaction-form-state.ts`, like `recurring-transaction-form-state.ts`. The update action does not change.

## The second button is `type="button"`

Enter presses the first submit button of the document, and the new button stands before "Add transaction". So it has `type="button"` and an `onClick` that runs the same steps as the submit of the form: dismiss the message, validate, save or focus the first wrong field. It has the same `onMouseDown` as "Add transaction". "Cancel" gets it too: after a save the focus is in the empty amount, so a press that takes the focus away shows the message of the amount, the link moves and the click is lost.

`isPending` disables the buttons only after the validation, which is asynchronous. A ref, set when the first valid save starts and cleared when its request ends, drops a second press that comes before that. It guards the edit form too, which shares the hook.

## The form after the save

A layout effect on the new `saved` state does, in this order: `reset` with the current type, currency and date and with `''` for the rest (never `undefined`), the focus on the amount, and `scrollIntoView({ block: 'nearest' })` of the message. It is a layout effect, so that nothing typed after the message appears is emptied. The focus goes to the element itself: `setFocus` of react-hook-form waits for a timer, and the scroll would come first. `nearest` after the focus brings the message back when the browser scrolled only as far as the amount. The fields stay open while a save runs, as today. The `reset` is intended for a value changed in that time too: a changed type, currency or date is kept, because the current value is read when the answer comes, and a changed amount, category or note is emptied. The message names what was saved. Nothing remounts the form with a `key`: the date would fall back to today.

## The live region is always there

The form without `transaction` always renders an element with `role="status"` above the type; only its content comes and goes. `useDismissibleState` compares by identity and empties it on every new save, so the same text is inserted again and announced again. The `Alert` inside must not keep its own `role="alert"`. The empty region must take no space: not a flex item of its own with a `gap`, and not `display: none`, which takes it out of the accessibility tree.

## The form outlives the refresh of the page

`revalidatePath` is needed: it also empties the cache of the browser that serves the back button. But with Next.js 16.5 every `revalidatePath` in an action renders the current page again, whatever path is named. `TransactionNewScreen` then shows `ReadFailureAlert` in place of the form when the source of the copy or the categories cannot be read, and the form loses its state.

A small client component in `packages/surfaces/src/transactions/ui/transaction-new-screen/` holds the last content that could be read and keeps showing it, in the same place of the tree, when a later render brings a read failure. On the first render there is nothing to hold, so a page that cannot be read at the start shows the failure as today. Another address mounts a new page, so nothing leaks from one copy to the next.

Not covered: when the profile itself cannot be read, the whole page fails and `error.tsx` is shown, as on every page.

## The row of buttons

From 768 px the buttons stand in a row inside a card of at most 32rem. Three Ukrainian texts do not fit into one line there, and `Button` does not wrap its text, so the row needs `flex-wrap: wrap`.
