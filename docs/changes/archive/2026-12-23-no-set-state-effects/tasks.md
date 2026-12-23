# Tasks

Read `design.md` first. Each test is marked **fails on `main`** or **regression guard**. Write the tests of a section first and run them against the unchanged code. A guard is seen to fail once with the named deliberate break of the new code; then undo the break and never commit it. Keep the results for the PR body.

Files that change, under `apps/money-tracker/src/app/[locale]/`:

- `categories/components/delete-category-dialog/`: `hooks/use-delete-category.ts`, `DeleteCategoryDialog.tsx`, `DeleteCategoryDialog.test.tsx`
- `transactions/components/transaction-filters/`: `hooks/use-search-field.ts` (new), `TransactionFilters.tsx`, `TransactionFilters.test.tsx`

And `docs/modernization/tasks/DEP-02-lint-format-tooling.md`, `docs/modernization/workstreams/ws4-sdd.md`, this folder.

## 1. Delete dialog (B1)

Tests in `DeleteCategoryDialog.test.tsx`; close, reopen and switch by rerendering with another `category`. The existing tests keep their assertions.

- [x] 1.1 Closing in the `reassign` mode with an error keeps the category name, both fields and the error while the popup is mounted, also when the same rerender passes a `categoryList` without the child. Hold the popup: stub `HTMLElement.prototype.getAnimations` with one animation whose `finished` never resolves, and remove the stub in `afterEach`. Let the `next-intl` mock of this file expose the `name` value, or the name cannot be asserted. **Fails on `main`.**
- [x] 1.2 Reopening the same category while the popup of 1.1 is still mounted shows the `confirm` mode without an error. **Regression guard**; break: do not reset when the id goes from `null` to a category.
- [x] 1.3 After a cancel in the `reassign` mode with a chosen target and an error, and after the popup is gone, the same category opens in the `confirm` mode with no error; going to `reassign` again shows no chosen target. **Regression guard**; same break.
- [x] 1.4 The same after a successful delete that went through `reassign`. **Regression guard**; same break.
- [x] 1.5 A switch from one category to another without closing: `confirm` mode, no targets, no error. **Regression guard**; break: reset only when the previous id was `null`.
- [x] 1.6 A failed delete shows its error, does not call `onClose`, and the error stays after a rerender with a new object of the same id. **Regression guard**; break: compare the objects instead of the ids.
- [x] 1.7 Implement design §2. Remove the effect and both suppressions.

## 2. Search field (B2)

Tests in `TransactionFilters.test.tsx` with fake timers. Simulate the arrival of a URL update by rerendering with other `params` and `searchParams`; `setSearchParams` must also write `search`. The existing tests keep their assertions.

- [x] 2.1 Text typed after an update was sent stays when that update arrives, and is sent itself afterwards. **Fails on `main`.**
- [x] 2.2 Two updates are sent; the arrival of the first, then of the second, leaves the text. **Fails on `main`.**
- [x] 2.3 A trailing space stays when the trimmed value arrives. **Fails on `main`.**
- [x] 2.4 Another `search` from outside, and then none, is shown in the field. **Regression guard**; break: keep the term for a foreign value.
- [x] 2.5 After an own update has arrived, going back to the previous value and forward to the own one updates the field both times. **Regression guard**; break: never empty the sent list.
- [x] 2.6 A foreign `search` that arrives before the debounce ends is shown, and `router.replace` is not called for the old text. **Fails on `main`.**
- [x] 2.7 "Clear filters" empties the field when the URL has a `search`, also when an own update was in flight. **Regression guard**; break: do not touch the term in the clear handler and treat `''` as an own value.
- [x] 2.8 "Clear filters" with a type filter and text that was not sent yet empties the field at once, and `router.replace` is called once only. **Fails on `main`.**
- [x] 2.9 Text that is sent, deleted and sent again as empty before anything arrives, then a link with that text: the field shows it. **Regression guard**; break: add the value to the sent list also when it equals the followed search.
- [x] 2.10 Implement design §3. Remove the effect and its suppression; the second effect stays as it is.
- [x] 2.11 `git grep -n "set-state-in-effect" -- apps` finds nothing, and `git diff main -- apps` adds no `oxlint-disable`.

## 3. Visual QA

Follow `docs/ai/knowledge/visual-qa.md`: the dev-server lock, the check of the checkout behind port 3000, the seeded operator. Both themes, both viewports. Captures are evidence for the PR and are not committed.

- [x] 3.1 Delete dialog: confirm; reassign with a category that has children; the error for a missing target; cancel and reopen the same category. Use a category created for the check when a delete must succeed, and look at the dialog while it closes with transitions on.
- [x] 3.2 Search field: type with pauses longer than 300 ms and a slowed network, with a space between two words; "Clear filters"; back and forward between two URLs with a different `search`. The filters use `router.replace`, so open the second URL as a navigation to get a history entry.
- [x] 3.3 Stop the servers and remove the containers and volumes you started.

## 4. Docs, archive and PR body

- [x] 4.1 DEP-02-F2 in `DEP-02-lint-format-tooling.md`: the `apps/money-tracker` part is done in #187, without the keyed remount named there. The `packages/shell` part stays open as story 10.
- [x] 4.2 `ws4-sdd.md`, row 10b: add `**Done:** #187 (PR #<number>).` as in the rows above it. The PR number is added once the PR exists.
- [x] 4.3 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-no-set-state-effects/` and add one `../` to the two `../../modernization/` links in `proposal.md`. There is no delta to apply.
- [x] 4.4 PR body notes: every test with its mark, and for each guard the break and the failure it gave; the visual QA evidence; the changes against `main` from design §1; a true `Knowledge delta:` line (`none`, unless a living document had to change).

## 5. Gates

Export the placeholder environment of the top-level `env:` block of `.github/workflows/ci.yml` first (phase rules).

- [x] 5.1 `pnpm turbo run test --filter=@supertool/money-tracker --force`
- [x] 5.2 `pnpm lint --force`, `pnpm type-check --force`, `pnpm fmt:check`, `pnpm stylelint --force`
- [x] 5.3 `pnpm lint:arch`, with no limit raised
- [x] 5.4 `pnpm test --force` (needs Docker), `pnpm build --force`
- [x] 5.5 `pnpm afk:specs check`
- [x] 5.6 `git diff main --stat` lists only the files named at the top, and nothing under `apps/e2e/baselines/`. The e2e suite, with the baselines, runs in `pnpm push`.
