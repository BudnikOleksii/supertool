---
id: DEBT-06
title: Carried-over debt — design-system primitives and accessibility
workstream: backlog
status: done
issue: 242
depends_on: [DEP-09]
touches: [packages/shared/ui/, packages/features/src/transactions-import/, packages/features/src/onboarding/, apps/storybook/, apps/money-tracker/, apps/e2e/]
size: M
human_gate: false
---
## Goal
Close the known gaps of the `packages/shared/ui` primitives after they are rewritten on Base UI.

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
| # | Item | Origin | Where (under `packages/shared/ui/src/`, T-90) | Verdict |
|---|---|---|---|---|
| 1 | `Select`: no empty-options state, and a controlled `value` missing from the options renders a blank trigger (no placeholder). | 1-4, 1-8 | `select/` | done in #325: `Select` shows `emptyMessage` in an empty popup, and `unknownValueLabel` for a value outside the options |
| 2 | `Select`: an option longer than the available width clips with no ellipsis or wrap. | 1-9 | `select/Select.module.scss` | done in #325: a long option wraps inside the popup, and the trigger cuts a long value with an ellipsis |
| 3 | `AspectRatio`: `ratio <= 0` produces broken geometry; no guard. | 1-10 | `aspect-ratio/` | done in #326: `AspectRatio` uses its default ratio, 16 / 9, for a ratio that is not a finite number above zero |
| 4 | Atoms have smoke tests only. Still missing: TimePicker keyboard wrap / disabled / NaN; Checkbox indeterminate + disabled; RadioGroup no-selection and disabled group; Alert without icon. (Avatar image fallback and Checkbox error are covered now.) | 1-10 | `time-picker/`, `checkbox/`, `radio-group/`, `alert/` | done in #326: each of these states has a test; `TimePicker` counts a part that is not a whole number as 0 and ignores a typed fraction |
| 5 | `Skeleton` pulse animation has no `prefers-reduced-motion` opt-out. | 1-10 | `skeleton/Skeleton.module.scss` | done in #326: `Skeleton` has no animation with `prefers-reduced-motion: reduce`; a story in a browser with that setting checks it |
| 6 | `Combobox`: `role="combobox"` on both the trigger and the inner search input. | 1-11 | `combobox/` | done in #325: the trigger is the only `combobox`; the search input is a `searchbox` |
| 7 | `Combobox`: a controlled `value` missing from `optionList` renders the placeholder instead of a "set but unresolved" state. | 1-11 | same | done in #325: the trigger shows `unknownValueLabel` in italics, and the value stays until a pick |
| 8 | `Combobox`: the trigger does not open-and-highlight on ArrowDown / Enter / Space. | 1-11 | same | done in #325: the three keys open the list and highlight the chosen option, or the first one |
| 9 | `BreadcrumbEllipsis` has no visually-hidden "More" label. Needs a visually-hidden convention in the package first. | 1-11 | `breadcrumb/` | done in #326: the ellipsis has a visually hidden text, `label`, with the default "More"; the style is the mixin `visually-hidden` |
| 10 | `Card` `withAction` layout does not engage when `<CardAction>` is wrapped in a Fragment. | 1-11 | `card/` | done in #326: `CardHeader` finds a `CardAction` at any depth of Fragments |
| 11 | `FieldError` dedups by `error.message`, so several message-less errors collapse into a one-item list. | 1-11 | `field/` | done in #326: `FieldError` shows each different message once, skips errors without a message, and renders nothing when no message is left |
| 12 | The Storybook a11y addon (`a11y: { test: 'error' }`) is not enforced by any gate: `turbo run test` is Vitest only. Wire a real Storybook a11y gate (`@storybook/addon-vitest` or the test runner) and confirm the Dialog `Open` story is clean. Consider doing it inside DEP-05. | 1-9 | `apps/storybook/` | closed by DEBT-09: `pnpm test` runs every story with the a11y check as an error |
| 13 | The a11y gate runs every story in the `light` theme only, so a contrast violation in the dark theme passes. DEBT-09 names the `initialGlobals` option of `storybookTest` as the way to add a dark pass. | review of #128 | `apps/storybook/vitest.config.mts` | done in #328: `vitest.config.mts` has one project per theme, so every story runs in both, and `UnderlineLink` as a button lost the grey background of the browser |
| 14 | The `SignUpForm` stories have no message for `authShared.firstName`, `firstNamePlaceholder`, `lastName` and `lastNamePlaceholder`: the stories show raw keys and the test log has 8 `MISSING_MESSAGE` errors (2026-12-22). The stories still pass, so the noise can hide a real error. | review of #128 | `apps/storybook/src/stories/SignUpForm.stories.tsx` | done in ARCH-08 (PR E): the story has the messages of the app |
| 15 | The UI font has no Cyrillic glyphs: Ukrainian text is drawn with the platform fallback font, a serif inside the Linux browser container. The visual baselines record it as is. | ARCH-03, BUG-01 | the font setup of `apps/money-tracker` and `apps/storybook` | done in #337: the app and Storybook draw Latin and Cyrillic text with Montserrat, and all baselines were written again |
| 16 | The alert for similar category names shows the names to the left of its title: a list that is a direct child of `Alert` lands in the icon column. | review of #188 | `packages/features/src/transactions-import/ui/near-duplicate-alert/`, `alert/` | done in #230: the list stands under the description, in the column of the title |
| 17 | On a phone a long file name breaks into many short lines beside the buttons "Replace file" and "Remove file". | review of #188 | `packages/features/src/transactions-import/ui/import-flow/ImportDropzone.module.scss` | done in #230: on a phone the buttons go under a name that does not fit beside them |
| 18 | In onboarding on a phone the hint of the import area wraps between "5.2" and "MB". | review of #188 | `packages/features/src/transactions-import/ui/import-flow/ImportDropzone.tsx` | done in #230: a no-break space joins the number and its unit wherever the import shows a size |
| 19 | In the onboarding card the steps and the title stand on the left, and the description below them is centred. | visual QA of ARCH-08 PR G | `packages/surfaces/src/onboarding/ui/OnboardingScreen.module.scss` | done in #235: the description stands on the left, like the title |
| 20 | In both onboarding steps the message of a failed request stays visible while the next request runs, and goes away only when that one ends. | visual QA of ARCH-08 PR G | `packages/features/src/onboarding/ui/` | done in #225: both steps clear the message before the next request starts |
| 21 | In the view by category the totals stand right after the names and not in a column on the right: the heading that `AccordionItem` puts around the trigger does not fill the row. The last category has no line at its bottom: `AccordionItem` removes the border of its last item. | visual QA of ARCH-08 PR F | `packages/shared/ui/src/accordion/Accordion.tsx`, `packages/features/src/transactions-by-category/ui/ByCategoryAccordion.module.scss` | done in ARCH-09 (09b, `transactions`): the content of a row fills the row, the totals end on one line, and the last category has its border. The change is in the view only: a wider heading in `AccordionTrigger` would move the arrow in the category tree |
| 22 | In the sign-in and sign-up form the message of a failed request stays visible when the next submit breaks a rule of a field, for example "Invalid email or password" next to "Please enter a valid email address". `ChangePasswordForm` clears it since DEBT-01 #9. | ARCH-08 PR E | `packages/features/src/auth/ui/` | done in #225: both forms clear the message in their own submit handler, before the fields are checked |
| 23 | The dialog that deletes a transaction keeps the message of a failed request while the next request runs. | story #225 | `packages/features/src/transaction-delete/ui/transaction-row-actions/use-delete-transaction.ts` | done in #295: the dialog clears the message before the next request starts |
| 24 | The dialog that deletes a category does the same. | story #225 | `packages/features/src/categories-manage/ui/category-list/use-delete-category.ts` | done in #300: the dialog clears the message before the next request starts |
| 25 | The forms on `useActionState` (profile, transaction, category) keep the message of the last request until the next one ends, and a submit that breaks a rule of a field does not remove it. | story #225 | `packages/features/src/{profile,transaction-form,categories-manage}/ui/` | done in #301: the three forms clear the message on every submit, before the fields are checked |
| 26 | In the categories step of onboarding the message of a failed request can stand next to "Import complete". | story #225 | `packages/features/src/onboarding/ui/categories-step/use-categories-step.ts` | done in #235: the message goes away when an import or its preview starts, and when the import succeeds |
| 27 | Only the home page sets a document title. Only the landing page and the category pages have a level-one heading: the other pages use `CardTitle` or a `title-l`, which render an `h2`. The import preview and the import result go from that `h2` to an `h4`. axe reports the first two on the import and onboarding pages, and the third on the preview. | visual QA of #230, review of #234 | `apps/money-tracker/src/app/[locale]/`, `packages/features/src/transactions-import/ui/` | done in #235: every page has a title of its own in both locales and one `h1`; the titles of the preview and of the result are an `h2`, and the alert inside them an `h3` |
| 28 | The message of a failed preview or import stays until the next answer: `handlePreview` and `handleExecute` change the results only when the request ends, so the old message stands next to the running request. The other forms clear it when the next request starts (items 20–26). | review of ARCH-09 09b | `packages/features/src/transactions-import/ui/import-flow/use-import-flow.ts` | done in #388: the flow removes the message before the next request starts, on the import page and in the onboarding |
| 29 | Some headings below the title still skip a level: the cards of the dashboard, the empty states of the lists and the amounts of the view by category are an `h3` or an `h4` right after the `h1`. | #235 | `packages/features/src/{analytics,transactions-list,transactions-by-category}/ui/` | done in #389: the titles of the cards, of the empty and error states and of the main categories are an `h2`, an amount is no heading, and an e2e check finds no skipped level on any page |

## Acceptance criteria
- Every item is either fixed with a test (and both-theme screenshots for visible changes), or closed with a one-line reason in this card.
