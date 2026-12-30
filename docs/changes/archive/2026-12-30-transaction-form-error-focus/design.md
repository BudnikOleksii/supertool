# Design

## 1. The focus follows a list of the form, not the library

`react-hook-form` 7.94.0 focuses the first wrong field in the order of registration (`_names.mount`). Here `register('date')` runs while the form renders, before the `Controller` of the currency and of the category. So the order is amount, date, note, type, currency, category.

- `useForm` gets `shouldFocusError: false`. The library focuses after `onInvalid`, now and once more in a timer, so with the option on it would take the focus back to the date.
- The hook has one constant list in the order of the screen: `amount`, `currency`, `categoryId`, `date`. The second argument of `handleSubmit` (`onInvalid`) finds the first name of the list that has an error and calls `setFocus(name)`. `setFocus` focuses in a timer.
- The two `Controller`s pass `field.ref` to their component, whose `ref` is the closed field. They still do not pass `field.onBlur`: the form validates on blur, and a message would appear earlier than today.

Rejected: registering the fields by hand in the right order. It hides the order of the screen in the order of calls, and a moved field breaks it without a sign.

## 2. The shared components change only when asked

`Combobox` and `CategoryPicker` are also used by other forms and by the filters. Their present prop `error` stays only the red look; it does not start to set `aria-invalid`, because that would change the other screens. New optional props:

| Component | Prop | Effect |
|---|---|---|
| `Combobox` | `ref` | the closed field (the trigger) |
| `Combobox` | `fieldLabel` | the name of the trigger is `<fieldLabel>, <text shown>`; without it, the text shown, as today |
| `Combobox` | `errorId` | `aria-invalid="true"` and `aria-describedby={errorId}` on the trigger; without it neither attribute |
| `CategoryPicker` | `ref` | the closed field (the trigger) |
| `CategoryPicker` | `isFormField` | the trigger has the role `combobox`, the name `<ariaLabel>, <text shown>` and, while open, `aria-controls` with the id of the main list; without it, the `button` with the name `ariaLabel`, as today |
| `CategoryPicker` | `errorId` | as in `Combobox`, only together with `isFormField`: a `button` cannot be invalid |

- The lists of `CategoryPicker` keep `ariaLabel` as their name, without the value.
- The name is joined with `, ` in the component. The label and the value are translated already, so no message is added.
- `Input` and `FieldError` pass their other props on (`aria-describedby`, `id`), so their code does not change. `FieldError` keeps `role="alert"`.
- The form passes `errorId` and `aria-describedby` only while the message is on the screen, so a description never points to a missing element.
