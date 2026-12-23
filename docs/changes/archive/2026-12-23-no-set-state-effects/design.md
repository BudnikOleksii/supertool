# Design

## 1. What `main` does, tried

Tried on 2026-12-23 with a throwaway prototype in a scratch worktree: 14 component tests (jsdom) against `main` and against the design below. Six failed on `main`; all 14 and the existing tests of both components and of `CategoryTree` passed with the design. The new code still needs its lint clean-up.

| Case | `main` |
|---|---|
| Type `cof`, the update is sent, type on to `coffee`, then the URL arrives with `cof` | field goes back to `cof` |
| `cof` and `coffee` are both sent, then `cof` arrives | field goes back to `cof` |
| Type `cof ` (trailing space); the URL holds the trimmed `cof` | the space is removed while typing |
| Type, then another `search` arrives before the debounce ends | the old timer still writes the typed text over the new URL |
| Type, then "Clear filters" before the debounce ends | field keeps the text, and the timer writes it back to the URL |
| Close the dialog in the `reassign` mode with an error | while the popup is still mounted, the fields, the error and the category name disappear |

## 2. Delete dialog

`category` becomes `null` on close, but the popup can stay mounted until its animations end. So the reset moves from "the id changed" to "a category was opened".

- One state object holds what the dialog shows: the opened category, `hasChildren`, the mode, both targets, the error.
- The hook also remembers the last seen `category?.id ?? null`. When it differs during a render, it stores the new one, and only if `category` is not `null` it prepares a fresh dialog state. This covers a switch and a reopening of the same category; closing leaves the content as it is.
- Compare ids, not objects: a refreshed object of the same category must not remove a visible error.
- `hasChildren` is decided at the opening. After a successful reassignment the refreshed `categoryList` no longer has the children, and the second field would disappear while the dialog closes. The option lists are still derived from the live `categoryList`, so no server list is copied into state.
- The hook returns the name of the opened category for the texts. While the dialog is open it reads the `category` prop, so a refreshed object still shows its current name; the remembered category is used only after the close. `open` and `handleConfirm` keep using the `category` prop, so a closing dialog cannot start a delete.

Rejected: **a keyed remount**, the idea noted in DEP-02-F2. A key by id does not reset when the same category is reopened before the popup unmounts, so it needs a counter in render state anyway. It would also drop `isPending`, so "Delete" would be enabled during a running delete.

## 3. Search field

A new hook `hooks/use-search-field.ts` owns the text and the debounce. The field must tell its own URL updates from foreign ones (clear, back, a link). Its state, in one object:

| Part | Meaning |
|---|---|
| term | the text in the field, untrimmed |
| unsent | the user typed and the debounce has not sent it yet |
| followed search | the last `params.search ?? ''` the field has seen |
| sent list | trimmed values that were sent and have not arrived yet |

Rules:

1. **Typing** sets the term and unsent, and starts the debounce.
2. **The debounce ends.** If nothing is unsent, do nothing. Otherwise send the typed value, clear unsent and add the trimmed value to the sent list. If that value equals the followed search, empty the list instead: the URL is back where it was, so nothing will arrive.
3. **"Clear filters"** sets the term to `''`, then does the bookkeeping of rule 2 for `''`, then calls `handleClearFilters`. The pending timer finds nothing unsent.
4. **The URL search differs from the followed one** (checked during render). Store it as followed, and:
   - it equals the trimmed term: keep the term, empty the list;
   - it is in the sent list: keep the term, drop the list up to and including its last occurrence;
   - otherwise it is foreign: it becomes the term, unsent is cleared, the list is emptied.

All of it is state, not refs: `react/refs` forbids reading a ref during render. `useDebouncedCallback` always calls the latest callback, so the callback sees the current unsent flag.

So the last action of the user wins. For rows 4 and 5 of §1 this differs from `main`, where the old timer wins; the story asks that clear and navigation update the field.

Known limit: a foreign navigation to exactly a value that is still in the sent list is taken for an own update. This needs a link opened within the time of one server render.

Rejected:

- **`key={params.search}` on the input.** It remounts on own updates and loses the focus and the typing.
- **Remembering only the last sent value.** Row 2 of §1 still fails.
