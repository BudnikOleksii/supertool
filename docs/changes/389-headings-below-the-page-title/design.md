# Design

## The row of an accordion

`AccordionTrigger` always wraps its button in an `h3` (Base UI `Accordion.Header`). It is used in three places:

| Where | Heading before it | Today | Now |
|---|---|---|---|
| Landing page, questions | `h2` | `h3` | `h3`, no change |
| Categories page | `h1` | `h3`, a skipped level | `h2` |
| View by category | `h1` | `h3`, a skipped level, and the total of the category is inside it | `div`: the row is not a heading |

`AccordionTrigger` gets the property `headerTag?: 'h2' | 'h3' | 'div'`, default `'h3'`, and passes it to `Accordion.Header` through `render`. The class of the header sets its margin to 0 and the button sets its own font, so the tag does not change the look.

**Why no heading in the view by category.** The total is a `p` already. It counts as a heading only because it is part of the text of the button inside the `h3`, so an `h2` there would fix the level (B4) and still announce the amount as a part of a heading (B3). The row stays a button with `aria-expanded`. A category without subcategories is no heading today either, so all rows of the view are now alike.

Rejected:

- **Keep a heading with only the name, and put the total beside it.** The total stands between the name and the arrow, and a press on it opens the row. Outside the button it needs an overlay and a new position of the arrow; the story asks for no change of the look.
- **`aria-label` on the heading.** It hides the amount from the name of the heading, but the amount stays inside it.
