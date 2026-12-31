# Design

## The chosen name wraps in its field

The closed `CategoryPicker` cuts the name with an ellipsis. Now the name wraps, and the field grows with it.

- `.trigger`: `min-height: 40px` in place of `height`, `padding: var(--spacing-2) var(--spacing-3)`, `text-align: left` (a button centres its lines). One line is 20 px, so a name that fits still gives a field of 40 px.
- `.triggerText`: `min-width: 0` and `overflow-wrap: anywhere` in place of the three properties of the ellipsis. The options of `Select` in `packages/shared/ui` show a long text the same way.
- The open list hangs on `top: 100%` of the root, so it stays under a higher field without a change.

The name is then on the screen all the time: the mouse, the keyboard and a touch need no step to read it. The accessible name of the field in a form already holds the whole text, so `CategoryPicker.tsx` does not change.

The filter of the transaction list uses the same component and wraps too. A switch for the forms only would keep the defect there and add a prop for nothing.

Rejected:

- `title`, which the collapsed sidebar uses: the browser shows it on hover only, not on the focus of the keyboard, and never on a phone.
- A tooltip component: `packages/shared/ui` has none, and a phone has no hover.
