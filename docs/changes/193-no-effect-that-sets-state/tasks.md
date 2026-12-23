# Tasks

Read `design.md` first. Each test is marked **fails on `main`** or **regression guard**. Write the tests of a section first and run them against the unchanged code. A guard is seen to fail once with the named deliberate break of the new code; then undo the break and never commit it. Keep the results for the PR body.

Files that change, under `packages/shell/src/components/`:

- `app-sidebar/`: `use-active-submenu.ts`, `use-active-submenu.test.tsx` (new)
- `theme-switcher/`: `use-is-hydrated.ts` (new), `ThemeSwitcher.tsx`, `ThemeSwitcher.test.tsx`
- `user-menu/`: `use-theme-radio.ts`, `use-theme-radio.test.tsx` (new), `UserMenu.test.tsx`

And `docs/modernization/tasks/DEP-02-lint-format-tooling.md`, `docs/modernization/workstreams/ws4-sdd.md`, this folder.

Two traps: `vitest.config.mts` of this package collects only `*.test.tsx`, so a hook test needs that suffix too. A new file that imports `next-intl` raises the `next-boundaries/allowed-modules` count of `packages/shell` above its limit, so tests that need the provider go into the existing test files.

## 1. Sidebar submenu (B1)

Tests in `use-active-submenu.test.tsx` with `renderHook`; navigate by rerendering with another `activeHref`. The nav list has one plain item and two parents, one of them with two children. The existing tests of `AppSidebar` keep their assertions; "auto-opens the active parent submenu after client navigation while mounted" stays the DOM-level guard.

- [ ] 1.1 A navigation to a child route opens its parent in the first commit with that route. Record the open list of every commit in a `useLayoutEffect` of the test callback. **Fails on `main`** (an extra commit with the parent closed).
- [ ] 1.2 A parent that the user closed on its active route stays closed when the hook rerenders with the same route. **Regression guard**; break: return the open list joined with the active parents on every render.
- [ ] 1.3 The same with a new `navItems` array of equal content. **Fails on `main`.**
- [ ] 1.4 A closed parent opens again on a navigation to its other child, and on leaving to a plain item and coming back; it stays closed while the plain item is active. **Regression guard**; break: never follow a new `activeHref`.
- [ ] 1.5 After a navigation to a plain item, a submenu that the user opened and one that an earlier route opened are both still open. **Regression guard**; break: replace the open list with the parents of the new route.
- [ ] 1.6 Implement design §2. Remove the effect and its suppression.

## 2. Theme controls (B2)

A hydration test renders with `renderToString` while the mocked `useTheme` returns `theme: undefined`, puts the HTML into a container, sets the mocked theme to `dark`, and calls `hydrateRoot` inside `act`. It collects `onRecoverableError` and `console.error`; both must stay empty. Unmount the root and restore the spy afterwards.

- [ ] 2.1 `ThemeSwitcher.test.tsx`: the server HTML holds the hidden placeholder, hydration reports nothing, and afterwards the select shows "Dark". **Regression guard**; break A: the server snapshot returns `true` (hydration mismatch); break B: the client snapshot returns `false` (stored theme never shown).
- [ ] 2.2 `use-theme-radio.test.tsx`: a small component that prints `selectedTheme`; the server HTML says `system`, hydration reports nothing, and afterwards it says `dark`. **Regression guard**; breaks A and B.
- [ ] 2.3 `UserMenu.test.tsx`: after hydration the opened menu has "Dark" checked. Let the `next-themes` mock of this file read a changeable theme, `system` by default. **Regression guard**; break B only: the menu content is not in the server HTML, so break A cannot show here, and 2.2 covers it.
- [ ] 2.4 Implement design §3: the hook, then both consumers. Remove both effects and their suppressions.
- [ ] 2.5 `git grep -n "set-state-in-effect" -- apps packages` finds nothing, and `git diff main -- apps packages` adds no `oxlint-disable`.

## 3. Visual QA

Follow `docs/ai/knowledge/visual-qa.md`: the dev-server lock, the check of the checkout behind port 3000, the seeded operator. Both themes. Captures are evidence for the PR and are not committed.

- [ ] 3.1 Sidebar on desktop (1440×900), signed in: go from the dashboard to a transactions page through a link in the page or the submenu and see the parent open; close it and see it stay closed; go to "By category" and see it open again; the collapsed rail.
- [ ] 3.2 The mobile drawer (Pixel 7): open it, toggle the submenu, navigate from it, open it again.
- [ ] 3.3 Theme controls after a reload with a stored `dark` and a stored `light` theme: the header select on the signed-out landing page, closed and open; the user menu open, with the stored theme checked. The browser console has no hydration warning.
- [ ] 3.4 Stop the servers and remove the containers and volumes you started.

## 4. Docs, archive and PR body

- [ ] 4.1 DEP-02-F2 in `DEP-02-lint-format-tooling.md`: replace "The `packages/shell` part stays open as story 10." and say that it is done in #193, so DEP-02-F2 is done.
- [ ] 4.2 `ws4-sdd.md`, row 10: add `**Done:** #193 (PR #<number>).` as in the rows above it. The PR number is added once the PR exists.
- [ ] 4.3 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-no-effect-that-sets-state/` and add one `../` to the two `../../modernization/` links in `proposal.md`. There is no delta to apply.
- [ ] 4.4 PR body notes: every test with its mark, and for each guard the break and the failure it gave; the visual QA evidence; the differences from `main` of design §1; a true `Knowledge delta:` line (`none`, unless a living document had to change).

## 5. Gates

Export the placeholder values of the top-level `env:` block of `.github/workflows/ci.yml` first, written out as literals (no `eval`). Run each command on its own from the worktree root.

- [ ] 5.1 `pnpm turbo run test --filter=@supertool/shell --force`
- [ ] 5.2 `pnpm lint --force`, `pnpm type-check --force`, `pnpm fmt:check`, `pnpm stylelint --force`
- [ ] 5.3 `pnpm lint:arch`, with no limit raised
- [ ] 5.4 `pnpm test --force` (needs Docker), `pnpm build --force`
- [ ] 5.5 `pnpm afk:specs check`
- [ ] 5.6 `git diff main --stat` lists only the files named at the top, and nothing under `apps/e2e/baselines/`. The e2e suite, with the baselines, runs in `pnpm push`.
