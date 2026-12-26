# Tasks

Story: #327

Files that change:

- `packages/features/src/bulk-delete/ui/`: `bulk-delete-provider/use-bulk-delete.ts`, `BulkDeleteProvider.test.tsx`
- `packages/features/src/transaction-delete/ui/`: `transaction-row-actions/use-delete-transaction.ts`, `TransactionRowActions.test.tsx`
- `apps/e2e/src/specs/transactions.spec.ts` and `apps/e2e/AGENTS.md`, only when section 3 proves the cause
- `docs/specs/transactions/spec.md` and this folder

Proof of each behaviour. "Bulk" is `packages/features/src/bulk-delete/ui/BulkDeleteProvider.test.tsx`, "single" is `packages/features/src/transaction-delete/ui/TransactionRowActions.test.tsx`:

| Behaviour | Test | Mark |
| --- | --- | --- |
| B1 | bulk, 1.1: no message while the second request is open | fails on `main` |
| B2, bulk dialog | bulk, 1.2: the same message comes back, and another one replaces the old one | regression guard |
| B2, single dialog | single, 2.3: the same message comes back; the existing "shows only the message of the next request when that fails as well" | regression guard |
| B3 | single, 2.1: Escape and "Cancel" while the request is open, then a failure; 2.2: the same, then a success | 2.1 and 2.2 fail on `main` |
| B4, bulk dialog | bulk, 1.3: opened again without the message | regression guard |
| B4, single dialog | the existing "forgets the error when the dialog is opened again" | regression guard |
| B5, the message | `apps/e2e/src/specs/transactions.spec.ts`, "drops the rows that are already gone after a bulk delete"; the existing bulk test "stays open when no row could be deleted, and selects none of them again" | section 3 |
| B5, the rows leave | the same e2e test; bulk, 1.4: the list is read again also after a second failure of another kind | 1.4 fails on `main` |

Hold a request with `prepareDeferred` of `@supertool/port-fakes/src/prepare-deferred`, and resolve it inside `act`. Before each "while it runs" assertion, wait until the confirm button is disabled.

## 1. The bulk dialog

- [x] 1.1 Test (B1), once with a first answer `TOTAL_FAILURE` and once with `{ status: 'error', code: 'UNKNOWN' }`: wait for the message and until "Yes, delete" is enabled, confirm again with the second request held. The dialog is open and has no alert. Keep the failure on the unchanged hook for the PR body.
- [x] 1.2 Test (B2): the first request fails, the second is held and then fails. One case with the same message, where the alert is gone in between and then back; one with another message, where the only alert has the new text.
- [x] 1.3 Test (B4): a request fails with `UNKNOWN`, the user closes the dialog and chooses "Delete selected" again (the rows are still selected): the dialog has no alert.
- [x] 1.4 Test (B5): the first answer is `TOTAL_FAILURE`, the second an error; after the dialog closes, `refresh` was called once. On `main` the second message hides that the rows are stale, and the list is not read again.
- [x] 1.5 In `use-bulk-delete.ts`, call `setDialogMessage(null)` on the line before `startTransition` in `handleConfirm`. Inside the transition React would show the reset only when the request ends.
- [x] 1.6 In the same hook, stop deriving "the rows are stale" from `dialogMessage`: keep it in a state of its own, set when an answer deleted nothing and reset when the dialog opens. `handleClose` calls `onStaleRows` by it. The existing tests about `refresh` stay green unchanged.

## 2. The dialog of one transaction

- [x] 2.1 Test (B3, failure): confirm with the request held; press Escape on the `alertdialog` and click "Cancel": the dialog is still open. Then resolve with `NOT_FOUND`: the dialog is open with the message, and Escape now closes it. Keep the failure on the unchanged hook for the PR body.
- [x] 2.2 Test (B3, success): the same, resolved with `{ status: 'success' }`: open until the answer, closed after it.
- [x] 2.3 Test (B2): two failures with the same code, the second request held: the alert is gone in between and back after it.
- [x] 2.4 In `handleOpenChange` of `use-delete-transaction.ts`, return early when `isPending`, as `handleClose` of the bulk dialog does. The successful delete closes with `setIsOpen(false)` directly, so it is not affected.
- [x] 2.5 See each regression guard of the table that is new (1.2, 1.3, 2.3) fail once with a deliberate break, in a scratch worktree as `phase-rules.md` describes.

## 3. The unstable e2e test

Do this before any edit of the spec. A longer timeout, a retry or a fixed wait is not a fix.

**The leading suspect, read from the code and not run: the test does not wait for the first delete.** The second page asserts `getRowByAmount(otherPage, 'UAH 80.00')` with `toBeHidden()`. That locator starts at `getByRole('main')`, and an open modal dialog of Base UI puts `aria-hidden` on everything outside it. So the assertion can pass while the confirmation is still open and its request still runs. `otherPage.close()` follows, and the bulk delete races that request. When the bulk delete wins, it deletes the row itself, the dialog closes on success, and no message ever appears.

- [x] 3.1 Confirm the parts of the suspect in a scratch worktree, with a temporary copy of the test:
  - hold the `POST` of the delete in `otherPage` with `otherPage.route`: `toBeHidden()` passes while the `alertdialog` is still visible;
  - with the `POST` still held when `otherPage` closes, the test fails like the reported failure. Record what the first page shows at that moment: a closed dialog and a list without the row support the suspect, an open dialog does not;
  - without the hold, leave `otherPage` open (closing it drops a held request) and let the `POST` go only after the bulk delete was answered, to show that the order of the two requests alone decides the result.
  Result: the second part did not hold as written. Closing a page releases a `POST` held with `page.route`, so the delete still ran and the test passed. With `fetch` delayed inside the page, closing it drops the request, as in the trace of 3.2: the old wait failed 4 of 4, the new one passed 4 of 4.
- [x] 3.2 Run the unchanged test with `--repeat-each` until it fails without a hold, up to 100 repeats, and read the trace of a failure: the order of the two `POST` requests, the body of the answer of the bulk delete, and whether the dialog was open. If it never fails, say so; 3.1 is then the proof.
- [x] 3.3 Check the rivals and note the evidence for or against each: the bulk action answers later than 10 s; the answer comes, but the provider was mounted again and lost its state; the API counts a missing row as deleted.
- [x] 3.4 Then one of three:
  - **The cause is in the test.** Wait in `otherPage` for something that exists only after the delete: the full remaining list, `expect(getAmountList(otherPage)).toHaveText(…)` without `UAH 80.00`, as the test already does at its end. The list can be read only when the dialog is closed. Show that the new test passes with the `POST` delayed as in 3.1. Add one line to "Writing specs" of `apps/e2e/AGENTS.md`: while a modal dialog is open, `getByRole` finds nothing outside it, so `toBeHidden()` on a row does not prove that the row is gone.
  - **The cause is in the product.** Fix it inside the scope of the story, with a test that fails on `main`, and add that test to the table above. When the behaviour is not in the delta yet, add it there.
  - **No proven cause.** The test stays as it is, and the PR body lists what was ruled out and how.
- [x] 3.5 On the final code, 30 passes in a row: `pnpm --filter @supertool/e2e test:e2e --build src/specs/transactions.spec.ts --project=desktop -g "drops the rows that are already gone" --repeat-each=30`.
- [x] 3.6 On the final code, the test under load: the whole `src/specs/transactions.spec.ts` with `--repeat-each=5`, which keeps all four workers busy. It replaces the five local runs of the full suite, which an afk phase may not start (T-138); the full suite runs in the pull request. A red run is never just repeated: find its cause first, then start the count again.

## 4. Visual QA

Follow `docs/ai/knowledge/visual-qa.md`. Captures are evidence for the PR and are not committed.

- [x] 4.1 In both themes, desktop and mobile, for both dialogs: after a failure, during the next request, and after it. For the failure, open the dialog, delete the same transaction in a second page, wait until its dialog is closed, then confirm. For "during", hold the next `POST` in the browser and then let it go; do not abort it, because the action then rejects and gives no message. Press Escape during the request of the single dialog: it stays open.
- [x] 4.2 Stop the servers and remove the containers and volumes you started.

## 5. Docs and archive

- [x] 5.1 Apply the delta: replace the three requirements of the same names in `docs/specs/transactions/spec.md`.
- [x] 5.2 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-delete-dialogs-stale-message-e2e/`.

## 6. Gates and PR body

- [x] 6.1 `pnpm turbo run test --filter=@supertool/features --force`
- [x] 6.2 `git diff origin/main --stat` lists only the files named at the top: nothing under `apps/e2e/baselines/` and no changed `lint:arch` limit.
- [x] 6.3 `pnpm gates` is green on the last commit of the branch.
- [x] 6.4 PR body notes: the tests of the table with their mark, the failures of 1.1, 1.4, 2.1 and 2.2 on the old code and the breaks of 2.5; the cause of the unstable test, how it was shown and whether it was in the test or in the product (or what was ruled out); the numbers of 3.2, 3.5 and 3.6; the visual QA evidence; the last line of 6.3; a true `Knowledge delta:` line, which names `apps/e2e/AGENTS.md` when 3.4 changed it.
