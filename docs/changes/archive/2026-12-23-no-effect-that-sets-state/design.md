# Design

Tried on 2026-12-23 with a throwaway prototype in a scratch worktree: the seven probe tests behind the tasks ran against `main` and against this design. Two failed on `main`; all seven and the 27 existing tests of `packages/shell` passed with the design. The new non-test code had no lint finding.

## 1. What differs from `main`

The first two rows were seen in the prototype; the third follows from the code and was not run.

| Case | `main` | Now |
|---|---|---|
| Navigation to a child route | one commit with the parent still closed, then a second one with it open | one commit, open |
| The user closed the active parent, then `navItems` arrives as a new array with the same route | the submenu opens again | stays closed, as the story asks. The app passes a constant list, so nobody sees this today |
| A theme control mounts in the browser without hydration | first commit without the stored theme (`ThemeSwitcher`: the hidden placeholder) | the stored theme at once |

## 2. Sidebar submenu

`useActiveSubmenu` keeps the open list and the last `activeHref` it followed, both in state. When `activeHref` differs during a render, it stores the new one and adds the parents of the new route to the open list. Parents that are already open are kept, whether the user or an earlier navigation opened them.

- **"The active route" is `activeHref`,** the nav item that `getActiveHref` finds, not the pathname. Going from one page to another below the same nav item does not reopen a closed submenu. This is what `main` does.
- A move between two children of the same parent changes `activeHref`, so it reopens the parent. `main` does this too.

Rejected: **deriving the open list from the route on every render.** A submenu closed by the user on its active route would open again.

## 3. Hydration guard

`useIsHydrated()` calls `useSyncExternalStore` with a subscribe function that never notifies, `true` as the client snapshot and `false` as the server snapshot. React uses the server snapshot for the server HTML and for the hydrating render, then renders again with the client one. The three functions are module constants, so the subscription is stable.

The hook lives in `packages/shell/src/components/theme-switcher/use-is-hydrated.ts`, next to `constants.ts`, which the user menu already imports from there. Both consumers go to one widget slice (`app-frame`), so the rule of two for `@supertool/lib` (target architecture §16) is not met.
