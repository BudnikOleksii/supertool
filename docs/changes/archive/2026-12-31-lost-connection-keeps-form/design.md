# Design

## One helper for the call of an action

The four forms await the action inside `useActionState` without a catch, so a rejected call is thrown in the render and the error screen replaces the form.

`requestAction(action)` in `packages/shared/lib/src/i18n-navigation/request-action.ts` returns the answer of `action`. When the call rejects, it calls `unstable_rethrow(error)` of `next/navigation` and then returns `{ status: 'error', code: UNKNOWN_ERROR_CODE }`. Its type is generic over the state, because the recurring form has its own `RecurringTransactionFormState` and the bulk delete its own result.

- **The rethrow comes first.** A saved transaction or rule ends in a redirect, which rejects the call in the browser. Without the rethrow a successful save would show an error message.
- **A new object for every failure.** `useDismissibleState` compares states by identity, so a shared constant would keep the message of a second failure hidden.
- **The place.** A feature cannot import another one, and `i18n-navigation` is the only directory of `lib` that may import Next.js (T-45); `toReadFailure` is there for the same reason (T-114).
- **The copies go away.** `requestAction` in `recurring-transaction-manage` and `fetchDeleteResult` in `bulk-delete` do exactly this, so both use the shared helper. `use-delete-account.ts` has another error code and stays.

The catch also covers a defect that the action throws on the server: the browser gets a rejection for it too. The form then stays with the general message instead of the error screen, as pause, delete and bulk delete already do.

Rejected: a catch in each of the four hooks (four more copies of a rule that is easy to get wrong), and a check of `navigator.onLine` (it does not see a server that is down).
