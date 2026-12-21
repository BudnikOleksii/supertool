---
id: DEP-09
title: Migrate packages/ui from Radix UI to Base UI
workstream: WS2
status: done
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

## Outcome — 09b

Checkbox, RadioGroup and Select run on Base UI `1.9.0` (not bumped). Props and exports are unchanged and no consumer in `apps/` changed. Removed from `packages/ui`: `react-checkbox`, `react-radio-group`, `react-select`. Left for 09c: `react-accordion`, `react-alert-dialog`, `react-dialog`, `react-dropdown-menu`, `react-popover`.

### Components

| Component | Result |
|---|---|
| Checkbox | Base UI `Checkbox`. The root is still a `<button type="button" role="checkbox">` (`render` + `nativeButton`), so the `ref` stays `HTMLButtonElement`. `checked` / `defaultChecked` still accept `'indeterminate'`: it maps to Base UI's `indeterminate` prop, and an uncontrolled `defaultChecked="indeterminate"` is kept in local state until the first change, as Radix did. `onCheckedChange` receives a boolean, as before. Selectors: `[data-checked]`, `[data-indeterminate]` (Base UI sets no `data-checked` while indeterminate). **DOM differs:** Base UI always renders its hidden `<input type="checkbox" aria-hidden>` next to the button (Radix only inside a form); the button gets a generated `id`; Radix's `value="on"` attribute on the button is gone (the value lives on the hidden input). |
| RadioGroup | Base UI `RadioGroup` + `Radio.Root`; items stay `<button type="button" role="radio">`. Selectors: `[data-checked]`. `value={null}` still means "controlled, nothing selected"; `onValueChange` receives a string. `orientation` is kept and sets `aria-orientation` / `data-orientation`; see the open questions for what it and `loop` no longer do. |
| Select | Base UI `Select` with `items={optionList}`, so the trigger shows the label. Positioner `side="bottom" align="start" sideOffset={4} alignItemWithTrigger={false}` keeps Radix's `position="popper"` placement. `--radix-select-trigger-width` / `--radix-select-content-available-height` → `--anchor-width` / `--available-height`; the highlighted item is styled with `[data-highlighted]` instead of `:focus`; `z-index` moved to the positioner. Base UI keeps the popup mounted but hidden after the first open; role queries ignore it. |

The written-out prop types put the button attributes on the element through `useRender({ defaultTagName: 'button', render, props })` and pass only the state props (`checked`, `disabled`, `name`, `value`, …) to the Base UI root: Base UI types its event handlers as `span` handlers without bivariance, so spreading `ComponentPropsWithoutRef<'button'>` onto the root does not type-check.

### Tests

- `packages/ui`: 100 tests (14 new): state attributes, controlled and uncontrolled indeterminate, disabled, `value={null}`, ref, `asChild`, Select open / pick / Escape.
- `packages/shell` switcher tests: they opened the Radix select with a synthetic Enter `keyDown`. Base UI opens through the browser's native button click, which jsdom does not synthesise, and accepts an option click only after a pointer press (or on the highlighted option). The tests now open with `fireEvent.click(trigger)` and pick with `pointerDown` + `click`. Component code in `packages/shell` is unchanged.

### Verification

- Storybook main-vs-branch screenshots of all 12 Checkbox / RadioGroup / Select stories (13 on the branch with the new `RadioGroup/DisabledItem`), light and dark, including `Select/Open`: byte-identical.
- Keyboard in Chromium (Storybook build and `next dev`): Checkbox Space toggles, Enter does not; RadioGroup Tab enters on the checked item, arrows move and check in both axes and loop, disabled items are skipped, Shift+Tab returns; Select Enter / Space / ArrowDown open on the selected item, arrows move without looping, Enter selects and closes, Escape and an outside click close and return focus to the trigger.
- In the app (`next dev`, seeded operator, both themes): bulk-select checkboxes and the action bar; the transactions and dashboard filter selects by mouse and keyboard; `CategoryForm` (type select in a `Controller`) created an income category and a subcategory; `ProfileForm` saved the language through its `Controller` select. Rendered attributes checked on the live DOM.

### Open questions for the owner

All three, together with the accepted DOM differences (hidden inputs, generated checkbox `id`, Select popup kept hidden after its first open), were decided by the owner as T-69: `orientation`, `loop` and `dir` stay as they are and are revisited in DEBT-06, and Enter submitting the enclosing form is accepted.

1. **RadioGroup `orientation` and `loop`.** Base UI's radio group always navigates with both arrow axes and always loops. The props stay in the type; `orientation` only sets `aria-orientation` / `data-orientation`, and `loop={false}` has no effect. No consumer passes either. Keep them as is, or drop them in DEBT-06?
2. **RadioGroup `dir`.** It stays a plain HTML attribute; Base UI reads the arrow direction from its `DirectionProvider`, not from the prop. No consumer passes it.
3. **Checkbox Enter inside a form.** Radix ignored Enter on a checkbox. Base UI also does not toggle, but it submits the enclosing form (implicit submission, like a native checkbox). The bulk-delete checkboxes are not inside a form. Accept?

## Outcome — 09c

Dialog, AlertDialog, DropdownMenu, Accordion and the Combobox popover run on `@base-ui/react` 1.9.0 (unchanged; 1.10.0 is still for Dependabot). Removed from `packages/ui`: `react-accordion`, `react-alert-dialog`, `react-dialog`, `react-dropdown-menu`, `react-popover`. With 09b merged, `packages/ui` has no `@radix-ui/*` dependency left; 09d keeps the repo-wide grep and the ARCH-02 follow-up. No consumer in `apps/` or `packages/shell` changed; two consumer tests opened a menu with a synthetic `keyDown Enter`, which only Radix handled, and now open it with `ArrowDown` (a real browser turns Enter on a `<button>` into a click, which jsdom does not).

### Components

| Component | Result |
|---|---|
| Dialog | Base UI `Dialog`. Trigger, title and description render the same elements (`render` on the trigger child, `render` function into `Typography` for title and description). |
| AlertDialog | Base UI `AlertDialog`. Action and Cancel are both `AlertDialog.Close`; a handler that calls `event.preventDefault()` keeps the dialog open, as with Radix (mapped to `preventBaseUIHandler()`). Initial focus goes to Cancel, as Radix did (`initialFocus` reads a ref that `AlertDialogCancel` registers through a context). |
| DropdownMenu | Base UI `Menu`. `onSelect(event: Event)` is kept on items: it receives a cancelable event, and `preventDefault()` keeps the menu open. `loopFocus={false}` (Radix default `loop={false}`), `collisionPadding` defaults to 0 (Radix default), Tab and Shift+Tab are swallowed inside the open menu as Radix did. `DropdownMenuLabel` is a plain `div` as in Radix: Base UI's `GroupLabel` needs a `Group` and adds `aria-hidden`. Radio items close the menu on select (`closeOnClick`, Radix default). |
| Combobox | Base UI `Popover` with the existing hand-written listbox, so the composition, ARIA (`role="combobox"` + `aria-label`, `aria-controls` → listbox, `aria-activedescendant`) and keyboard hook stay. `--radix-popover-trigger-width` → `--anchor-width`; z-index moved to the positioner. Tab in the search input stays in the popup (Radix looped focus inside the content). |
| Accordion | Base UI `Accordion`. `type` / `collapsible` / string-or-array `value` map onto Base UI's array value and `multiple`; a non-collapsible single accordion cancels the collapse through `eventDetails.cancel()`. Base UI 1.9 dropped roving focus between triggers (APG update); the component restores Radix's ArrowUp/ArrowDown (or Left/Right when horizontal, RTL-aware), Home and End, looping, skipping disabled triggers (`utils/get-accordion-navigation-target.ts`); the owner kept this navigation (T-70). The root now carries `data-slot="accordion"`. |

Shared: `checkIsNativeButtonRender` in `packages/ui/src/lib/` sets `nativeButton` on trigger parts from the `asChild` child (an intrinsic element other than `<button>` → `false`, a component such as `Button` → `true`).

### Behaviour kept equal to Radix (checked)

Checked side by side in a Storybook build of `origin/main` and of the branch (scripted key presses, active element and open state after each step), and in the running app on `:3000`:

- Focus trap and Tab / Shift+Tab cycling in Dialog and AlertDialog; initial focus (Dialog: close button, AlertDialog: Cancel); Esc closes and returns focus to the trigger; an outside click closes Dialog and does not close AlertDialog.
- Menu: Enter, Space and ArrowDown open with the first item focused; ArrowDown/ArrowUp/Home/End and typeahead move; no wrap at the ends; Enter/click on an item runs it, closes and returns focus; Tab keeps the menu open; Esc closes with focus back on the trigger.
- Outside click on the menu and the combobox closes without moving focus back to the trigger (Radix skipped the return after an outside interaction; Base UI does not by default, so the components set `finalFocus` from the `outside-press` reason).
- Combobox: focus lands in the search input; arrows, Enter, Esc, outside click and the trigger toggle behave the same.

### Known differences

- **Menu:** ArrowUp on the trigger opens the menu with the last item focused (Radix ignored ArrowUp); kept as the WAI-ARIA menu-button behaviour (T-70). `onSelect` + `preventDefault()` on a **radio** item no longer keeps the menu open: Base UI cannot skip the close without skipping the selection. No consumer uses either.
- **Accordion:** a closed trigger has no `aria-controls` (Base UI sets it only while the panel is mounted); Radix always set it.
- **Dialog (no app consumer):** opened by touch, Base UI focuses the popup instead of the first tabbable element.
- **Types:** the public prop types are written out (09a rule). Props that only existed as Radix internals and have no consumer are no longer in the types: `forceMount`, `onOpenAutoFocus`, `onCloseAutoFocus`, `onEscapeKeyDown`, `onPointerDownOutside`, `onFocusOutside`, `onInteractOutside` on the contents; `loop`, `avoidCollisions`, `collisionBoundary`, `hideWhenDetached`, `updatePositionStrategy` on `DropdownMenuContent`; `dir` on `DropdownMenu`; `asChild` on parts whose structure is fixed (accordion trigger and content, menu label, separator, radio group, radio item, alert-dialog content/title/description). Accepted by the owner as T-70, together with the two behaviour points below; DEBT-06 revisits the primitive APIs.
- **Storybook pixels:** the Combobox, DropdownMenu and Badge `outline` stories differ from `origin/main` by 18–44 anti-aliased pixels on 1px borders (5 500 on the open combobox, whose list sits on the same rows). The only computed-style difference on those pages is `body { position: relative; }`; the crops at 4× are indistinguishable. All other stories are byte-identical (the two animated Skeleton stories differ between runs of the same build, as in 09a).

### iOS 26+ backdrop

Applied with the pattern of the Base UI Dialog docs: the Dialog and AlertDialog backdrops stay `position: fixed` with `min-height: 100dvh` and switch to `position: absolute` under `@supports (-webkit-touch-callout: none)` (iOS only), and `_normalize.scss` sets `body { position: relative; }`. Desktop and Android keep the fixed backdrop. Not checked on an iOS device.

### Animations

The entry animations moved from `@keyframes` to transitions on `[data-starting-style]`. No exit animation was added: Radix had none, so the popups still unmount at once.

## Outcome — 09d (2026-12-21)

- **No `@radix-ui/*` left.** 09a, 09b (#114) and 09c (#112) each removed their packages; after #112 `git grep -i radix` finds no import, no manifest entry and no lockfile entry. The remaining mentions are history (cards, the inventory snapshot, decisions T-14, T-69, T-70) and the contour (below).
- **Dependabot:** the `@radix-ui/*` ignore entry in `.github/dependabot.yml` is removed (it existed only until this card).
- **"Only `shared/ui` may import `@base-ui/*`"** is already enforced: `adapter-boundaries/ui-vendors` (ARCH-02d, #107, §14 row 21) allows `@base-ui/*` only in `@supertool/ui` (today `packages/ui`, after ARCH-04 `packages/shared/ui`), with no limit. The rule keeps `@radix-ui/*` in the same entry on purpose: removing it would make Radix an unknown module that the rule allows everywhere; as it stands, Radix is allowed only in `@supertool/ui`, which has none.
- **Base UI version:** the migration stayed on 1.9.0 (owner decision in "Outcome — 09a"); 1.10.0 comes through Dependabot.
- Decisions of the sub-tasks: T-69 (09b), T-70 (09c).

Follow-ups: DEBT-06 (primitive APIs, including the props T-69 and T-70 left or dropped) and DEBT-09 (Storybook a11y gate) can start now.
