---
id: DEP-09
title: Migrate packages/ui from Radix UI to Base UI
workstream: WS2
status: todo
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
