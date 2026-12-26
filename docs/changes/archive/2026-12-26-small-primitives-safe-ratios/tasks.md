# Tasks

Story: #326

Read `design.md` first. Files that change:

- `packages/shared/ui/src/{aspect-ratio,time-picker,skeleton,breadcrumb,card,field}/`: component or styles, and the test
- `packages/shared/ui/src/{checkbox,radio-group,alert}/`: the test only, unless a test finds a defect
- `packages/shared/ui/src/styles/_mixins.scss`
- `apps/storybook/vitest.config.mts` and `apps/storybook/src/stories/{AspectRatio,TimePicker,Checkbox,RadioGroup,Alert,Skeleton,Breadcrumb,Card,Field}.stories.tsx`
- `packages/shared/ui/AGENTS.md`, `apps/storybook/AGENTS.md`, `docs/modernization/tasks/DEBT-06-design-system-a11y.md`, `docs/specs/{dashboard,transactions,categories}/spec.md`, and this folder

No caller changes: no screen uses `AspectRatio`, `TimePicker`, `BreadcrumbEllipsis` or `CardAction`, and every `FieldError` of the app passes one message or children. Only the `Skeleton` change reaches a user, so only it has a spec delta.

## Proof of each behaviour

Test files are in `packages/shared/ui/src/<component>/`, stories in `apps/storybook/src/stories/`. A story with `play` runs in the Chromium of the CI job `storybook` and proves what jsdom cannot: layout and media queries.

| Behaviour | Proof | Steps | Mark |
| --- | --- | --- | --- |
| B1 | `AspectRatio.test.tsx`; `AspectRatio.stories.tsx` for the box | 1.1, 1.2 | fails on `main` |
| B2 | `Skeleton.stories.tsx`, story `ReducedMotion` | 2.1, 2.2 | fails on `main` |
| B3 | `Breadcrumb.test.tsx`; `Breadcrumb.stories.tsx` for the hidden text | 3.1, 3.2 | fails on `main` |
| B4 | `Card.test.tsx`; `Card.stories.tsx` for the layout | 4.1, 4.2 | fails on `main`; the header without an action is a guard |
| B5 | `Field.test.tsx` | 5.1 | fails on `main` |
| B6, `TimePicker` | `TimePicker.test.tsx`; `TimePicker.stories.tsx` for the disabled state | 6.1, 6.2, 6.3 | the fraction fails on `main`; the rest are guards |
| B6, `Checkbox` | `Checkbox.test.tsx` | 6.4 | regression guard |
| B6, `RadioGroup` | `RadioGroup.test.tsx`; `RadioGroup.stories.tsx` for the keyboard | 6.5 | regression guard |
| B6, `Alert` | `Alert.test.tsx`; `Alert.stories.tsx` for the layout | 6.6 | regression guard |

## 1. `AspectRatio` (B1)

- [x] 1.1 Test and code: for each of `0`, `-1`, `NaN`, `Infinity` and `-Infinity` the variable `--aspect-ratio` has the value of the default ratio (16 / 9). A valid ratio is kept (the existing test).
- [x] 1.2 Story `InvalidRatio` with `ratio: 0`: `play` measures the box and expects its height to be 9/16 of its width, with 1px of tolerance.

## 2. `Skeleton` (B2)

- [x] 2.1 `apps/storybook/vitest.config.mts`: the second project of `design.md` 1. All existing stories still run once, in the first project.
- [x] 2.2 Story `ReducedMotion` with the tag `reduced-motion`, then the styles: `play` expects the media query to match, `animation-name` to be `none`, `opacity` to be `1`, a background that is not transparent, and a box of the given size. Run it before the change of the styles and keep the failure for the PR body.
- [x] 2.3 Guard: `play` of the story `Line` expects an animation, so that nobody loses it for the other users.

## 3. `BreadcrumbEllipsis` (B3)

- [x] 3.1 Tests and code: without a prop the ellipsis has the text `More`; with `label` it has that text. Neither the text nor an element around it has `aria-hidden` or `role="presentation"`; the icon has `aria-hidden`. Add the mixin `visually-hidden` and use it for the text.
- [x] 3.2 Story `Collapsed` passes a `label` of its own. `play` finds the text, and expects its box to be at most 1px by 1px and the ellipsis to stay 24px by 24px.

## 4. `CardHeader` (B4)

- [x] 4.1 Tests and code: `withAction` is set for a `CardAction` inside one Fragment, and inside a Fragment in a Fragment. Guards: a header without an action does not have the class, also when its title and description stand in a Fragment.
- [x] 4.2 Story `WithActionInFragment`: `play` expects the title to end one column gap before the action, both on the same top line, and the action to end at the inner edge of the header. On `main` the title takes only half of the row.

## 5. `FieldError` (B5)

- [x] 5.1 Tests and code: `[Required, Required, Too short]` gives two list items in this order; `[Required, no message]` gives the plain text without a list; `[no message, undefined, empty message]` renders nothing. "No message" is a missing or an empty `message`. Children still win over `errors`.
- [x] 5.2 Story `WithSeveralErrors` in `Field.stories.tsx`: two different messages, one of them twice, and an entry without a message.

## 6. The states without a test (B6)

A defect that one of these tests finds is fixed in the same step and marked "fails on `main`" in the PR body.

- [x] 6.1 `TimePicker`, keyboard: ArrowUp on 23 hours gives `00`, ArrowDown on 0 hours gives `23`, the same for the minutes with 59; the other part does not change. A step in the middle of the range changes by one.
- [x] 6.2 `TimePicker`, a value that is not a time (`design.md` 4): `''`, `abc`, `12`, `ab:30`, `12.5:30` and `99:99` show two parts of two digits, in range, and the next ArrowUp reports a valid time. A typed `1.5` is not reported. Fix the fraction.
- [x] 6.3 `TimePicker`, disabled: the unit test expects both inputs to be disabled. The story `Disabled` has a `play` that presses Tab and expects no input of the picker to have the focus, then clicks and types and expects `onChange` not to be called. Do not send `fireEvent.keyDown` to the disabled input: a browser sends no key to it, so that test would show a defect that a user cannot meet. Story `NotATime` for the value `12.5:30`.
- [x] 6.4 `Checkbox`, indeterminate and disabled at once: `aria-checked` is `mixed`, the control is disabled, and a click changes nothing and does not call `onCheckedChange`. Story `DisabledIndeterminate`.
- [x] 6.5 `RadioGroup` without a choice: with neither `value` nor `defaultValue` no radio is checked, and a click chooses one and reports it (`null` has a test already). `RadioGroup` disabled as a whole: the group has `aria-disabled`, every radio is disabled, and a click changes and reports nothing. Story `NoSelection`, where `play` presses Tab and expects the focus on the first radio and still no choice; the story `Disabled` exists, and its `play` expects Tab to reach no radio.
- [x] 6.6 `Alert` without an icon (`design.md` 3): the unit test expects the title and the description in the alert, and no `svg`. `play` of the story `Default` expects both texts to begin on the same line, the description below the title, and the space on the left to equal the space on the right. Add a story `WithIcon` whose text begins to the right of the icon, for comparison. No style changes.

## 7. Visual QA, docs and archive

- [x] 7.1 Every changed state has its story, and the accessibility check of the stories is green without a rule turned off.
- [x] 7.2 Visual QA through `docs/ai/knowledge/visual-qa.md`, light and dark: the new and changed stories, and a dashboard or a transaction list while it loads, with and without reduced motion. No page of the app uses `CardAction`; look at a page with a `CardHeader` without an action (`/settings`) instead, and say so in the PR body.
- [x] 7.3 The visual baselines of `apps/e2e` and the limits of `lint:arch` do not change.
- [x] 7.4 `packages/shared/ui/AGENTS.md`: the mixin `visually-hidden`, and that a caller passes a translated `label` to `BreadcrumbEllipsis`. `apps/storybook/AGENTS.md`: the tag `reduced-motion`, its project, and that such a story is red in `storybook dev` unless the browser asks for less motion.
- [x] 7.5 The rows 3, 4, 5, 9, 10 and 11 of DEBT-06 say "done in #326" with one line on how.
- [x] 7.6 Apply the three deltas to the living specs and move this folder to `docs/changes/archive/<YYYY-MM-DD>-small-primitives-safe-ratios/`.
- [x] 7.7 Notes for the PR body: the failures on `main` of B1 to B5, how the check of B2 was run, the mark of each test of B6, and a true `Knowledge delta:` line that names the files of 7.4.
- [x] 7.8 `pnpm turbo run test --filter=@supertool/ui --filter=@supertool/storybook --force`, then `pnpm gates` green in the last commit of the branch.
