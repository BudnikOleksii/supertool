# Design

The facts below were checked in the code of `@base-ui/react` 1.10.0 and in the Chromium of the story tests.

## 1. An unknown value goes to Base UI as `null`

Base UI resets a `Select` whose chosen option leaves the list while the items are mounted: it calls `onValueChange` with the value of the first render, or with `null`. A probe story with the value "b" fell back to the first value "a" when option "b" was removed. This breaks behaviour 2, because the user picked nothing. The event has the reason `none`, the same as a typeahead pick on the closed trigger, so a filter in `onValueChange` cannot tell the two apart.

So `Select` works out the state itself and gives `SelectPrimitive.Root` the value only when an option has it, and `null` otherwise. Base UI resets only a value that is not `null`. The text of the trigger is then our own child of `SelectPrimitive.Value`, not the lookup of Base UI, which shows the raw value (an id). Base UI marks the trigger with `data-placeholder` for `null`, so the muted placeholder style must not reach the unknown state.

The state of both controls, in this order: an option has the value → known; the value is empty → placeholder; else → unknown. The app is never told about an unknown value: `onValueChange` runs only for a pick.

## 2. Texts come through props

| Prop | On | Default |
| --- | --- | --- |
| `unknownValueLabel` | both | `Unknown value` |
| `emptyMessage` | `Select` | `No options` |
| `placeholder` | `Select` | none, as today |

`@supertool/ui` has no i18n, and the defaults follow the English defaults that `Combobox` has. A caller passes a translated text when a user can reach the state:

| Caller | Unknown value | Empty `Select` |
| --- | --- | --- |
| parent in `CategoryForm` | yes: the type changes after a parent was chosen | not a `Select` |
| both targets in `DeleteCategoryDialog` | yes: the list is read again while the dialog is open | not a `Select` |
| currency in the transaction form, the profile and onboarding | no: a code outside the list is dropped before it reaches the field | not a `Select` |
| every `Select` (type, sort, language, theme) | no: fixed options, and the values are parsed first | no: fixed options |

`Select` gets `placeholder` because behaviour 2 needs a "nothing chosen" to differ from. No caller has an empty value today, so none passes it.

An unknown value is drawn in the normal text colour, at full opacity and in italics; the placeholder stays muted and upright. The raw value is not shown.

## 3. The trigger keeps the role `combobox`, the search input becomes a `searchbox`

The trigger is the control the user meets in the form, open or closed, so its role does not change with its state. The input takes `role="searchbox"`. That role allows `aria-activedescendant` and `aria-autocomplete`, which announce the highlighted option, but not `aria-expanded`; the trigger has that one. The other way, a trigger that is a combobox only while closed, changes the role of an element that keeps its name.

## 4. The keyboard opens through `onKeyDown`, not through the click

Enter and Space on a button arrive as a click with `detail` 0, and so does the click of a screen reader or of `fireEvent`. The click is therefore no sign of the keyboard. The closed trigger handles ArrowDown, Enter and Space in `onKeyDown`, prevents the default (so no click follows) and opens with the highlight. The click path stays as it is.

- With an unknown value no option is chosen, so the first one is highlighted. With an empty list nothing is.
- The popup mounts after the state is set. The scroll to the highlighted option has to run when the list is there, or a chosen currency far down the list is highlighted out of sight.
- Escape closes today without the reset of the highlight that the other ways of closing do. With a highlight on open, the next click would show it. One function therefore owns every opening and closing (next point).
- **The return of the focus.** `finalFocus` reads `isClosedByOutsidePressRef`, which today only `onOpenChange` of the popover root writes. An opening from `onKeyDown` does not pass there: after an outside press the flag would stay `true`, and a later pick would leave the focus on `<body>`. So one function changes the open state, and it alone writes the flag, on every call: `true` only for a close with the reason `outside-press`, `false` for every opening and every other close. It also resets the search and the highlight on a close. The click and the outside press (`onOpenChange`), the opening keys, Escape and a pick all call it; nothing else sets the open state or the flag.
- **A held key.** The focus moves to the search input while the key may still be down. A repeated Enter would then pick the highlighted option, or clear the chosen one, and a repeated Space would type into the search. The input ignores (and prevents) the repeats (`event.repeat`) of the Enter or Space that opened the list, until the first keydown that is not a repeat. A held ArrowDown goes on down the list, as arrows do today.
- Picking the chosen option clears it, as today. With the highlight on it, Enter twice does that. Behaviour 6 keeps this rule; the report of the spec phase names it for the owner.

## 5. The empty text of `Select` stands beside the listbox

axe rejects a text inside an empty `role="listbox"` (`aria-required-children`), and an empty listbox alone passes. The text is a sibling of `SelectPrimitive.List` in the popup, and the list points to it with `aria-describedby`.
