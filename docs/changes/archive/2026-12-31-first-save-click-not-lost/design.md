# Design

## The press on the save button does not take the focus

The transaction form validates on blur (`mode: 'onBlur'`). A press on the save button moves the focus, so the wrong field is left while the mouse button is down. Its message appears, the button moves, the release lands on another element, and the browser sends no `click`. The same happens in the other direction: a corrected value drops its message on blur, and the button moves up.

The save button of `TransactionForm` gets an `onMouseDown` that calls `event.preventDefault()`. The default action of `mousedown` is the move of the focus; without it no field is left, nothing on the page moves, and `click` and `submit` come as usual. The submit then validates every field and moves the focus to the first wrong one, as today. `mode: 'onBlur'` stays.

What follows from it:

- After a mouse save the focus stays in the field, not on the button. A keyboard user sees no difference: Tab and Enter do not send `mousedown` before the focus moves.
- A press that is released outside the button saves nothing and shows no message. The message comes when the user really leaves the field.
- The handler stays in `TransactionForm`, not in the shared `Button`: other buttons need the focus, for example the ones that open a dialog and get the focus back.

Rejected:

- **Validation only on submit, as in the recurring form.** Behaviour 4 and acceptance criterion 2 keep the validation on blur.
- **A fixed space under each field for its message.** It changes the look of the form, and a message on two lines still moves the button.
- **Submit on `mousedown`.** The user could no longer cancel by a release outside the button, and the save could run twice.

## The recurring form has no fix

`use-recurring-transaction-form.ts` uses `mode: 'onSubmit'` and `reValidateMode: 'onChange'`, so leaving a field neither shows nor removes a message, and the button stays in place. This is already a requirement ("The form does not send a value that is not valid"). By the notes of the story it gets the tests only.
