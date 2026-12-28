# Design

## 1. Who asks for the new preview

The browser does, in `use-import-flow.ts`. `executeAction` answers with the code `CONFLICT`, as it does today without a change in `prepare-import-error-state.ts`; the hook then calls `previewAction` with the same file. The import endpoint has no other 409 (`docs/changes/archive/2026-12-27-api-tells-how-many-rows/design.md`, 3), so the code alone means "the preview is out of date".

A new preview inside the execute action was not taken: it saves one upload of at most 5.2 MB, but gives the action a second kind of answer that repeats what the preview action returns.

Both requests are one step of `useImportStep`: the controls stay locked and the host hears `true` once and `false` once. If they were two steps, the host could start another action between them. The old preview stays on the screen, locked, until the new one arrives.

## 2. The token on its way

`previewToken` is a field of the form data of the execute action, next to `file`. The hook takes it from the preview in its state, which is the one on the screen. The form data of a preview holds only the file.

`BackendApi.transactions.importExecute` gets a second, required parameter `previewToken: string`. The API accepts an import without a token and then compares nothing, so a forgotten token would bring the defect back without a sign. With a required parameter it does not compile. For the same reason the action answers `VALIDATION_ERROR`, and does not call the API, when the form data has no text in this field.

## 3. The message

It stands where the message of a failed import stands, under the preview and its button. Above the preview it could be out of view: the button is at the end of a list of categories that can be long.

It is an `Alert` of the default variant with two parts:

- the title says that nothing was imported and why. It is always shown, and is not a heading, so the order of the headings does not change;
- the description points to the new numbers. It is shown only when there is a new preview.

When the new preview fails, the old one is removed, because it is known to be wrong. The title, the error of the preview and the button "Preview import" remain.

The message goes away when the file is replaced or removed, when a preview starts by hand, and when the user starts the import again. The last two have to happen before `runStep`, outside its transition: React shows an update inside an async transition only when the action has ended. It also lets a screen reader announce the message again after a second 409.

## 4. The list of errors

The API counts errors, not rows: a row with two wrong fields counts twice. The text says "errors", never "rows".

`rowErrorCount` is optional in `ImportActionError`, because `details` is a free object in the contract. The screen shows the total only when it is a number greater than the length of the list.

The list scrolls inside a box of 16 rem. A story with 50 errors fails the a11y gate in both themes (axe `scrollable-region-focusable`; tried on 2026-12-27), so the box becomes a labelled region that takes the focus: `<section aria-labelledby=… tabIndex={0}>` around the `ul`. The rule is not turned off.

## 5. The story

`ImportFlow` is the first story whose component reaches `Link` of `@supertool/lib/src/i18n-navigation/navigation`. That module loads `next/navigation`, which fails in Vite with "process is not defined" (tried on 2026-12-27). An alias in `apps/storybook/.storybook/main.ts` from this module to a small file in `.storybook/`, whose `Link` is a plain `<a>`, solves it (tried as well).
