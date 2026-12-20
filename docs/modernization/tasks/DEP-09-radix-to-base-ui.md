---
id: DEP-09
title: Migrate packages/ui from Radix UI to Base UI
workstream: WS2
status: in-progress
depends_on: [DEP-04, ARCH-03]
touches: [packages/ui/src/components/atoms/{aspect-ratio,avatar,checkbox,radio-group,select,separator}/, packages/ui/src/components/molecules/{accordion,alert-dialog,breadcrumb,combobox,dialog,dropdown-menu}/, packages/ui/package.json, pnpm-workspace.yaml, apps/money-tracker/src/app/**/layout.tsx]
size: L
human_gate: false
---
## Goal
Replace all 12 `@radix-ui/react-*` packages with Base UI (`@base-ui/react`, newest stable). Today that is 1.10.0, but check again. The public API of every `@supertool/ui` component stays unchanged, so consumer apps need no changes.

## Context
- Decision T-14
- Docs: https://base-ui.com/react/overview/quick-start, the component pages, and "Composition" (the `render` prop / `useRender`). Use context7 or fetch the docs; don't work from memory.
- Memories: `ui-package-lint-test-a11y-gotchas`, `ui-stories-need-visual-qa`, `pascalcase-component-filenames`
- Inventory: Radix is imported only in `packages/ui`.

| Component | Radix package | Base UI counterpart / approach |
|---|---|---|
| atoms/AspectRatio | react-aspect-ratio | No primitive. Use CSS `aspect-ratio` in SCSS and keep the component API. |
| atoms/Avatar | react-avatar | `Avatar` |
| atoms/Checkbox | react-checkbox | `Checkbox` (+ `CheckboxGroup` if needed) |
| atoms/RadioGroup | react-radio-group | `RadioGroup` + `Radio` |
| atoms/Select | react-select | `Select` |
| atoms/Separator | react-separator | `Separator` |
| molecules/Accordion | react-accordion | `Accordion` |
| molecules/AlertDialog | react-alert-dialog | `AlertDialog` |
| molecules/Breadcrumb | react-slot (`asChild`) | `useRender` / `render` prop |
| molecules/Combobox | react-popover | `Combobox`, or `Popover` if the current composition must stay. Decide by keeping behaviour identical, including the two-pane cascading category picker that uses it. |
| molecules/Dialog | react-dialog | `Dialog` |
| molecules/DropdownMenu | react-dropdown-menu | `Menu` |

## Sub-tasks (one agent each)
- **DEP-09a — setup + simple components** (do this first).
  - Add `@base-ui/react` to the catalog.
  - Do the one-time app setup from the quick-start: a portal root, `isolation: isolate` on the app root, and the iOS backdrop note if it applies.
  - Migrate AspectRatio, Avatar, Separator and Breadcrumb.
- **DEP-09b — form controls:** Checkbox, RadioGroup, Select. These must keep working with react-hook-form `Controller`.
- **DEP-09c — overlays and menus:** Dialog, AlertDialog, DropdownMenu, Combobox/Popover, Accordion. Focus trap, return focus, Esc and outside-click behaviour must match.
- **DEP-09d — finish** (after b and c):
  - Remove every `@radix-ui/*` dependency.
  - Grep that none are left anywhere.
  - Add a follow-up to ARCH-02: only `shared/ui` may import `@base-ui/*`.

Sub-tasks b and c touch different directories, so they can run in parallel. Each one bumps `packages/ui/package.json`; regenerate the lockfile when you rebase.

## Rules
- **CSS state selectors change:** `[data-state='open']` becomes Base UI's `[data-open]`, `[data-checked]` and similar. Update every `.module.scss`. Animations use Base UI's `data-starting-style`/`data-ending-style`.
- **Keep the component props and exports.** Map `asChild` to `render` inside the component. If a prop cannot be kept, stop and ask the human; don't change consumers silently.
- **Tests:** update the co-located tests and stories. Keep the a11y checks (ARIA roles, the combobox `aria-label`).
- **No extra wrappers.** Don't add new abstraction layers.

## Acceptance criteria
- `grep -r "@radix-ui" apps packages` finds nothing (after DEP-09d).
- `pnpm --filter @supertool/ui test`, lint, stylelint and type-check are green with `--force`.
- Storybook builds, and every migrated component's stories render in both themes, including open, checked and disabled states.
- The e2e suite (ARCH-03) is green, and the visual baselines match or every diff is explained.
- Keyboard checks pass for each overlay: Tab, Shift+Tab, Esc, arrow keys in menus/select, and Enter/Space.

## Verification
Gates, then `pnpm test:e2e`, then playwright-cli screenshots of the transactions page (dialogs, the category picker, bulk delete confirm), settings (danger zone alert dialog) and the user menu, in both themes.

## Related debt (from DEBT triage, 2026-12-21)
DEBT-06 (gaps of the `packages/ui` primitives) is **not** part of this card: it runs as one pass right after DEP-09d, so that this migration keeps behaviour and public API identical (T-66). The Storybook a11y gate is [DEBT-09](DEBT-09-storybook-a11y-gate.md), also after DEP-09d.

## Outcome — 09a

Setup and the four simple components are done. 09b and 09c can start; 09d closes the card.

### Owner decisions (2026-12-21)

- **`@base-ui/react` stays at 1.9.0 in the 09a PR.** 1.10.0 arrives through Dependabot as a minor update. 09b and 09c re-check the version when they start and do not bump it inside a component PR unless Dependabot's PR has already merged.
- **The AspectRatio DOM difference is accepted:** one element with CSS `aspect-ratio` instead of Radix's wrapper plus absolutely positioned inner `div`. Props and exports are unchanged, the app has no consumer, and the stories are pixel-identical.
- **The `asChild` edge case is an accepted behaviour change:** a child that is not a single element now renders the component's default element instead of nothing or an error.

### Version

`@base-ui/react` **1.9.0** (published 2026-10-09), in the catalog and in `packages/ui`. 1.10.0 came out on 2026-12-18 12:50 UTC and was 2 days 10 hours old when 09a ran, so it fell under the 3-day release-age rule. It can be taken from 2026-12-21 12:50 UTC on. The site documents the newest release, so every API used here was checked against the installed 1.9.0 sources.

### App setup

- **Portal root: applied.** Quick start, "Portals": "To make portaled components always appear on top of the entire page, add the following style to your application layout root" — a wrapper inside `<body>` with `isolation: isolate`. In the app this is the `div` in `apps/money-tracker/src/app/[locale]/layout.tsx` (`layout.module.scss`); in Storybook it is the `withPortalRoot` decorator in `.storybook/preview.ts`, which covers the canvas and the docs pages. Radix portals also append to `<body>`, so they sit above the root as before.
- **iOS 26+ Safari: not applied, left for 09c.** The note reads: "Backdrops such as those used by dialogs must use `position: absolute` instead of `position: fixed` … For this to work after the page is scrolled, the following style must be added to your global styles: `body { position: relative; }`". Nothing uses a Base UI backdrop yet, and the two halves belong together: 09c adds `body { position: relative; }` to `packages/ui/src/styles/_normalize.scss` in the change that moves the Dialog and AlertDialog backdrops to `position: absolute`.
- `sonner` is not mounted in the app today. When a `Toaster` is added, mount it outside the isolated root, or dialogs will cover the toasts.

### Components

| Component | Result |
|---|---|
| AspectRatio | No primitive. `aspect-ratio: var(--aspect-ratio)` in SCSS, the ratio set as an inline custom property, `asChild` through `useRender`. **DOM differs:** one element instead of Radix's wrapper plus absolutely positioned inner `div`; `data-radix-aspect-ratio-wrapper` is gone. `className`, `style`, `ref` and the other props still land on the `data-slot="aspect-ratio"` element, which is now `position: relative`. |
| Avatar | Base UI `Avatar`. Same elements (`span` / `img` / `span`). `delayMs` maps to `delay`. **DOM differs slightly:** an image without `alt` gets `alt=""`, and the `img` carries `data-starting-style` for one frame while it mounts. |
| Separator | Base UI `Separator`. DOM identical to Radix: `role="none"` when decorative, otherwise `role="separator"` with `aria-orientation` only when vertical; `data-orientation` unchanged, so the SCSS did not change. The file is now a client component (see the server-boundary note below). |
| Breadcrumb | `@radix-ui/react-slot` replaced by `useRender` in `BreadcrumbLink`. DOM identical. `ref` is now forwarded with `asChild` too (Radix code dropped it). |

Props and exports are the same for all four; Storybook's autodocs tables list the same props before and after. One edge differs everywhere `asChild` is used: with a child that is not a single element, Radix `Slot` rendered nothing or threw, and the components now render their default element with that child.

Removed from `packages/ui`: `react-aspect-ratio`, `react-avatar`, `react-separator`, `react-slot`. Left for 09b: `react-checkbox`, `react-radio-group`, `react-select`. Left for 09c: `react-accordion`, `react-alert-dialog`, `react-dialog`, `react-dropdown-menu`, `react-popover`.

### For 09b and 09c

- **Imports:** one entry per component, `@base-ui/react/<name>` (`import { Separator as SeparatorPrimitive } from '@base-ui/react/separator'`, `import { useRender } from '@base-ui/react/use-render'`).
- **Public prop types are written out, not derived from the primitive.** Extend the element's props (`ComponentPropsWithoutRef<'div'>`) and add the props the component had (`asChild`, `decorative`, `delayMs`, …). `ComponentPropsWithoutRef<typeof Primitive>` would drop those and expose Base UI's `render` and function-valued `className` / `style`. A prop type that has to match Base UI is taken from it: `AvatarPrimitive.Image.Props['onLoadingStatusChange']`.
- **`asChild` → `render`:** `prepareAsChildProps(asChild, children)` in `packages/ui/src/lib/` returns `{ render, children }`. Spread it last on a Base UI part (`<Primitive {...props} {...prepareAsChildProps(asChild, children)} />`), or destructure it for `useRender({ render, props: { …, children } })`. The child element keeps its own children and props; class names are joined and handlers chained, as with `Slot`. Trigger parts (09c) also need Base UI's `nativeButton` to match the rendered element.
- **Server boundary:** a prop set to `undefined` is dropped when a server component renders a client one. A file that overrides a Base UI default with `undefined` therefore needs `'use client'`; without it Separator rendered `aria-orientation` on `role="none"` in the app while the jsdom test passed. `useRender` itself works in a server component (checked in `next dev` with `BreadcrumbLink asChild` around `next/link`).
- **Selectors:** nothing changed for these four. Base UI Avatar parts expose no state attribute; Separator keeps `data-orientation`. The mapping in "Rules" above applies to the rest.
- **Tests:** assert `tagName`, `getAttribute` / `hasAttribute` and `classList` (no jest-dom matchers), and add one `asChild` test per part that supports it. jsdom does not show server-boundary problems, so look at the rendered attributes in the running app as well.
- **Regression check used here:** build Storybook from `origin/main` and from the branch, screenshot every story from both and compare the files. All 92 stories were byte-identical except the two animated Skeleton stories, which also differ between two runs of the same build.
