# Design

The facts below come from a probe story on `main` in the Chromium of the story tests.

## 1. The reduced-motion check is a second browser project of the story tests

jsdom applies no media query, and a page of the app shows its placeholders only while the API answers, so an e2e spec would depend on timing. `apps/storybook/vitest.config.mts` therefore gets a second project:

- `storybook` runs every story except those with the tag `reduced-motion` (`storybookTest({ tags: { exclude } })`).
- The new project runs only the stories with that tag (`tags: { include }`), in a browser with `playwright({ contextOptions: { reducedMotion: 'reduce' } })`. Its browser instance needs a `name` of its own: without one Vitest stops with "Cannot define a nested project for a chromium browser".

The probe ran in both projects: `matchMedia('(prefers-reduced-motion: reduce)')` was false in the first and true in the second, and the skeleton had the animation `pulse` in both, which is the defect. The CI job `storybook` runs `vitest run`, so it needs no change.

A tagged story first asserts that the media query matches. If the option of the browser is lost, the test fails instead of passing without a check. The same assertion fails in the panel of `storybook dev` when the browser does not ask for less motion; that is expected.

## 2. The room for `CardAction` stays a decision of `CardHeader`

`checkHasCardAction` looks into Fragments recursively and `withAction` stays the class. It does not look into other components: an action that a component of the caller renders is not found, as today. Rejected: `:has(> .cardAction)` in the styles. It would work too, but the decision would leave the code that a unit test can reach.

## 3. `Alert` without an icon keeps its look

Without an icon the icon column is 0 wide and its gap stays. In an alert 400px wide the text runs from 33 to 367: the same space on both sides, because the empty action column does the same on the right. Nothing overlaps or lands in the wrong column, so this is not a defect. Every alert of the app has no icon; another inset would be a new look, which the story excludes. The test is a guard.

## 4. What counts as a time in `TimePicker`

A part of the value that is not a whole number counts as 0; a whole number outside the range is clamped, as today. The guard for `NaN` alone lets a fraction through: the value `12.5:30` shows `12.5` in the hours. Typing has the same gap and reports `1.5:30`, so a typed text that is not a whole number is ignored, like a letter today.

## 5. A label for `BreadcrumbEllipsis`

The prop is `label`, with the English default `More`, like the other texts of the package. The root loses `role="presentation"` and `aria-hidden`; the icon keeps `aria-hidden`. The text is a visually hidden `span`, not `aria-label`, because a `span` without a role takes no name. The style is the mixin `visually-hidden` in `styles/_mixins.scss`, the package's place for shared styles.
