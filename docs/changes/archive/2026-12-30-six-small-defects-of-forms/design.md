# Design

## B4: a browser test of the package `storybook`

A colour under the pointer needs a real `:hover`. jsdom has none, and the `userEvent` of a `play` function only sends events. The e2e suite cannot show it either: no screen has the variant `secondary`. So `apps/storybook/vitest.config.mts` gets one more project, a plain browser project (`@vitest/browser-playwright`, Chromium, no `storybookTest` plugin) that runs `src/browser-tests/**/*.test.tsx`.

- The mouse comes from two custom commands of the project (`test.browser.commands`): hover a button by its name through `iframe.getByRole(…).hover()`, and hold or release the mouse through `page.mouse`. Playwright hovers a disabled button without a wait for "enabled".
- The test loads `@supertool/ui/src/styles/index.scss`, sets `data-theme` on `<html>`, and renders `Button` with `transition: none`, so the colours are read at once.
- A probe on the code of `main` worked this way: hover and press change the colours of `disabled` and of `aria-disabled="true"` buttons in every variant except `link`, in both themes.
- `vitest.config.test.mts` counts the projects that have `plugins`. The new project has none, so the count of the story projects stays.

The rule in `Button.module.scss`: the hover and active rules of each variant get the condition `:where(:not(:disabled, [aria-disabled="true"]))`. `:where` adds no specificity, so a class that a screen passes to a button still wins as before. `pointer-events: none` is no option: the cursor `not-allowed` would be lost. The shared mixin `hover` stays as it is, because other elements use it.

## B5: the cause

Reproduced in Chromium on a plain `<input type="date">`. A date that is typed only in part has the value `''` and `validity.badInput`. When its last part is cleared, the value stays `''`, so the browser sends no `input` and no `change`; only `badInput` becomes false, and it is false at `keyup`. React calls no `onChange`, the form does not check again, and "Enter a valid date." stays under an empty field. The same happens to a complete date that is cleared part by part: the first Backspace makes it incomplete. A complete date that is cleared at once sends `input` and loses its message on `main` already.

The end date field therefore checks itself again on `keyup` (`trigger('endDate')`), only while it has an error.

"Clear" in the date picker was tried in Chromium with the keyboard only, on an end date with only a day and its message. The mouse click was not tried.

- With the keyboard, "Clear" ends with a `keyup` in the field, so the message goes away.
- With the mouse, the message is expected to stay; this was not tried with the mouse. It is concluded from the keyboard with Enter held down, so that no `keyup` followed: the message stayed. A mouse click gives no `keyup` either. The value was `''` before, and it was set by code once (`react-hook-form` writes the default value into the field), so Chromium probably sees no change. A check on `onInput` was tried and did not help, so it is not in the code. The message then stays until the next key, change or save, and a save is accepted. The owner accepted B5 without this case (C1).

Not on blur: a message that goes away on blur moves the button during the press, and the click is lost.

## B6: who hides the message

The message of a preview or an import is state of `ImportFlow` (slice `transactions-import`); the default categories belong to `onboarding`, and a slice does not import another. `ImportFlow` already hears of the request through `disabled`, which the host sets while its own request runs. When `disabled` changes from false to true, the flow drops its messages and keeps the file and the preview, with the function that its own next request uses (`hideMessages`).

`useImportFlow` takes `disabled` and keeps its previous value in state. It compares the two during the render, as `use-date-draft.ts` of `analytics` does, and calls `hideMessages` only when `false` became `true`. So a message that is set later, while `disabled` stays `true`, is not removed.

No new prop and no change of `CategoriesStep.tsx`. The host sets `disabled` for "Skip for now" and "Continue" too, so the message goes away there as well, which is the rule that the other messages of this step follow.
