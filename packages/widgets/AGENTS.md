# packages/widgets — `@supertool/widgets`

Composite blocks that several screens share (architecture doc §4). Source package: no build, no `exports` map, no barrel file.

A block belongs here only when all three hold: it needs domain data or ports; it coordinates two or more features or is layout chrome; two or more surfaces, or `app-shell`, use it. Otherwise it is a component of `@supertool/ui` or a part of its one surface.

## Commands

```bash
pnpm turbo run test --filter=@supertool/widgets --force    # vitest + jsdom
pnpm --filter @supertool/widgets type-check
pnpm --filter @supertool/widgets lint
```

## Layout

`src/<slice>/<segment>/<file>`, segments `ui`, `model`, `lib` with the import direction `ui → model → lib`. There is no `api` segment. Import exactly `@supertool/widgets/src/<slice>/<segment>/<file>`; a directory inside a segment is private, as in `packages/features/AGENTS.md`.

- `app-frame/`: the frame around every screen. Spec: `docs/specs/navigation/spec.md`. The only slice.
  - `ui/AppShell`: with `userName` the sidebar, the top bar and the user menu; without it a plain header with the theme and the language select. `footer` is shown only in the plain frame, after `<main>`, so that a `<footer>` in it is a `contentinfo` landmark; the host decides on which page (T-150). The padding of `<main>` comes from the tokens `--page-padding-*` of `@supertool/ui`. The host passes the tools (`ui/tool-link`: `ToolLink`, with the address and whether the tool is open), the navigation items and the callbacks: `AppShellSection` of [packages/app-shell](../app-shell/AGENTS.md).
  - `ui/nav-item`: `NavItem`, the type of a navigation item. `labelKey` is a key of `appFrame.labels`, `icon` a key of `ui/nav-icon`, so that a tool config is plain data that a server component can pass on (§6: `lucide-react` stays in a `ui` segment). A new icon is a new key there.
  - `ui/app-shell/`: private. `sidebar/` (also the mobile drawer), `switchers/` (the two selects of the plain header), `user-menu/`.
  - `model/active-route`: `getActiveHref`, the one matcher for the active item. `model/theme-option`: the themes; `scripts/check-i18n-parity.mjs` reads the file, so a move changes that script, `scripts/ops/changed-areas.mjs` and `scripts/ops/turbo.json` too.

## Rules

- **The list of tools** (`ToolNav`): the open tool has `aria-current="true"` on all of its pages and a client-side link to its start. Another tool is another origin, so its link is a plain `<a>`, with the locale prefix added by hand, for the default language too: an address without a prefix opens in the language of the cookie, which another tab may have changed. `aria-current="page"` stays for the one page link.
- **The active item** of the sidebar comes from `getActiveHref`: the longest `href` that is the page or a page above it.
- **`SidebarContext`** is private to the slice (T-53): `ui/app-shell/sidebar/sidebar-context`. Nothing outside the frame reads whether the sidebar is open.
- **The language switch** lives in `AppShell`, for both places that offer it: it waits for `onLocaleChange`, then opens the same path with its query in the new language, also when `onLocaleChange` rejects. It reads the query from `location` at the moment of the choice: `useSearchParams` would render the whole frame again on every filter.
- The theme is known only in the browser. `use-is-hydrated` keeps the first render equal to the one of the server.
- **Messages.** The slice reads the namespace `appFrame` (`app-frame.json`) and nothing else (T-49). `ToolNav` translates `nameKey` of the tools registry, a full key.
- **Tests** mock `@supertool/lib/src/i18n-navigation/navigation` and `next-themes`, no module of the slice.
- No suppression and no architecture limit above zero in this package.
