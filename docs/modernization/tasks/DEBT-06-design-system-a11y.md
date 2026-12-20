---
id: DEBT-06
title: Carried-over debt — design-system primitives and accessibility
workstream: backlog
status: todo
depends_on: [DEP-09]
touches: [packages/ui/, apps/storybook/]
size: M
human_gate: true
---
## Goal
Close the known gaps of the `packages/ui` primitives after they are rewritten on Base UI.

## Context
- Carried over from the BMAD ledger by AI-03 so nothing is lost when BMAD is retired. None of these items blocks the shipped PoC; each has a conditional trigger.
- Sources (archived, read-only): `docs/history/bmad/implementation-artifacts/deferred-work.md` (the ledger), the epic retros `epic-5…7-retro-*.md` in the same folder, and the story files named in each item.
- Each item was open on `main` at `fc075f3` (2026-12-20). Re-verify an item against the code before you work on it.

## Human gate
The human triages this card first: for each item, decide do / drop / move into another card. Do not start work on the whole card at once.

- Depends on DEP-09: that card rewrites these components on Base UI. Several items describe Radix behaviour and may disappear. Re-check every item against the new implementation first, and close the ones that no longer apply.

## Items
| # | Item | Origin | Where (under `packages/ui/src/components/`) |
|---|---|---|---|
| 1 | `Select`: no empty-options state, and a controlled `value` missing from the options renders a blank trigger (no placeholder). | 1-4, 1-8 | `atoms/select/` |
| 2 | `Select`: an option longer than the available width clips with no ellipsis or wrap. | 1-9 | `atoms/select/Select.module.scss` |
| 3 | `AspectRatio`: `ratio <= 0` produces broken geometry; no guard. | 1-10 | `atoms/aspect-ratio/` |
| 4 | Atoms have smoke tests only. Missing branch coverage: TimePicker keyboard wrap / disabled / NaN; Checkbox indeterminate + disabled + error; RadioGroup no-selection and disabled group; Alert without icon; Avatar image-404 fallback. | 1-10 | `atoms/` |
| 5 | `Skeleton` pulse animation has no `prefers-reduced-motion` opt-out. | 1-10 | `atoms/skeleton/Skeleton.module.scss` |
| 6 | `Combobox`: `role="combobox"` on both the trigger and the inner search input. | 1-11 | `molecules/combobox/` |
| 7 | `Combobox`: a controlled `value` missing from `optionList` renders the placeholder instead of a "set but unresolved" state. | 1-11 | same |
| 8 | `Combobox`: the trigger does not open-and-highlight on ArrowDown / Enter / Space. | 1-11 | same |
| 9 | `BreadcrumbEllipsis` has no visually-hidden "More" label. Needs a visually-hidden convention in the package first. | 1-11 | `molecules/breadcrumb/` |
| 10 | `Card` `withAction` layout does not engage when `<CardAction>` is wrapped in a Fragment. | 1-11 | `molecules/card/` |
| 11 | `FieldError` dedups by `error.message`, so several message-less errors collapse into a one-item list. | 1-11 | `molecules/field/` |
| 12 | The Storybook a11y addon (`a11y: { test: 'error' }`) is not enforced by any gate: `turbo run test` is Vitest only. Wire a real Storybook a11y gate (`@storybook/addon-vitest` or the test runner) and confirm the Dialog `Open` story is clean. Consider doing it inside DEP-05. | 1-9 | `apps/storybook/` |

## Acceptance criteria
- Every item is either fixed with a test (and both-theme screenshots for visible changes), or closed with a one-line reason in this card.
