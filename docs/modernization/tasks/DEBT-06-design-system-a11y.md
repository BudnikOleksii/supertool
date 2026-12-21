---
id: DEBT-06
title: Carried-over debt — design-system primitives and accessibility
workstream: backlog
status: todo
depends_on: [DEP-09]
touches: [packages/ui/, apps/storybook/]
size: M
human_gate: false
---
## Goal
Close the known gaps of the `packages/ui` primitives after they are rewritten on Base UI.

## Context
- Carried over from the BMAD ledger by AI-03 so nothing is lost when BMAD is retired. None of these items blocks the shipped PoC; each has a conditional trigger.
- Sources (archived, read-only): `docs/history/bmad/implementation-artifacts/deferred-work.md` (the ledger), the epic retros `epic-5…7-retro-*.md` in the same folder, and the story files named in each item.
- Each item was open on `main` at `fc075f3` (2026-12-20). Re-verify an item against the code before you work on it.

## Human gate
Triage is done (2026-12-21): the verdicts are in the tables below. `human_gate` is off; work follows the verdicts.

## Triage (2026-12-21)
Triage rules (owner, 2026-12-21; decisions T-66, T-67 and T-68 in [decisions.md](../decisions.md)): frontend debt is not fixed on its own, it travels with the slice or wave that moves its code and becomes an acceptance item there; an item already fixed on `main` is closed with its evidence; code work happens only in separate stories or cards, never on a whole DEBT card at once. Every item was re-verified against `main` at `5c0a3a7` on 2026-12-21.
- **The card runs as one pass right after DEP-09d and is not folded into DEP-09** (T-66): DEP-09 must keep behaviour and public API identical, which is how the migration is verified. Re-verify items 1, 2, 3, 6, 7 and 8 after DEP-09c: Base UI may close some of them by itself.
- Item 12 becomes its own card, [DEBT-09](DEBT-09-storybook-a11y-gate.md); the owner approved the `@storybook/addon-vitest` dev dependency.
- Items 5, 10 and 11 are not Radix components and are unaffected by DEP-09.

## Items
| # | Item | Origin | Where (under `packages/ui/src/components/`) | Verdict |
|---|---|---|---|---|
| 1 | `Select`: no empty-options state, and a controlled `value` missing from the options renders a blank trigger (no placeholder). | 1-4, 1-8 | `atoms/select/` | do: one pass after DEP-09d (this card) |
| 2 | `Select`: an option longer than the available width clips with no ellipsis or wrap. | 1-9 | `atoms/select/Select.module.scss` | do: one pass after DEP-09d (this card) |
| 3 | `AspectRatio`: `ratio <= 0` produces broken geometry; no guard. | 1-10 | `atoms/aspect-ratio/` | do: one pass after DEP-09d (this card) |
| 4 | Atoms have smoke tests only. Still missing: TimePicker keyboard wrap / disabled / NaN; Checkbox indeterminate + disabled; RadioGroup no-selection and disabled group; Alert without icon. (Avatar image fallback and Checkbox error are covered now.) | 1-10 | `atoms/` | do: one pass after DEP-09d (this card) |
| 5 | `Skeleton` pulse animation has no `prefers-reduced-motion` opt-out. | 1-10 | `atoms/skeleton/Skeleton.module.scss` | do: one pass after DEP-09d (this card) |
| 6 | `Combobox`: `role="combobox"` on both the trigger and the inner search input. | 1-11 | `molecules/combobox/` | do: one pass after DEP-09d (this card) |
| 7 | `Combobox`: a controlled `value` missing from `optionList` renders the placeholder instead of a "set but unresolved" state. | 1-11 | same | do: one pass after DEP-09d (this card) |
| 8 | `Combobox`: the trigger does not open-and-highlight on ArrowDown / Enter / Space. | 1-11 | same | do: one pass after DEP-09d (this card) |
| 9 | `BreadcrumbEllipsis` has no visually-hidden "More" label. Needs a visually-hidden convention in the package first. | 1-11 | `molecules/breadcrumb/` | do: one pass after DEP-09d (this card) |
| 10 | `Card` `withAction` layout does not engage when `<CardAction>` is wrapped in a Fragment. | 1-11 | `molecules/card/` | do: one pass after DEP-09d (this card) |
| 11 | `FieldError` dedups by `error.message`, so several message-less errors collapse into a one-item list. | 1-11 | `molecules/field/` | do: one pass after DEP-09d (this card) |
| 12 | The Storybook a11y addon (`a11y: { test: 'error' }`) is not enforced by any gate: `turbo run test` is Vitest only. Wire a real Storybook a11y gate (`@storybook/addon-vitest` or the test runner) and confirm the Dialog `Open` story is clean. Consider doing it inside DEP-05. | 1-9 | `apps/storybook/` | closed by DEBT-09: `pnpm test` runs every story with the a11y check as an error |

## Acceptance criteria
- Every item is either fixed with a test (and both-theme screenshots for visible changes), or closed with a one-line reason in this card.
