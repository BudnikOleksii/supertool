# Design

The numbers are read from the styles, not measured: the test of task 1.1 measures them.

## 1. Where the space of a row lives

Today the trigger of the accordion has a padding of 16px above and below the name, and the row has a gap of 8px. When the buttons wrap, both stand between the name and the buttons: 24px, and the buttons touch the lower edge of the row.

CSS cannot tell a wrapped row from one that is not wrapped, so one set of values has to serve both. On a phone (below `breakpoints.media-m`) most of the space moves from the trigger to the row:

| | Today, and from `media-m` up | Phone |
| --- | --- | --- |
| `.row` `padding-block` | none | `var(--spacing-3)` (12px) |
| `.row` `row-gap` | `var(--spacing-2)` (8px) | `var(--spacing)` (4px) |
| `.trigger` `padding-block` | `var(--spacing-4)` (16px) | `var(--spacing)` (4px) |
| A row with one line | 56px | 12 + 32 + 12 = 56px |
| From the name to the buttons in a wrapped row | 16 + 8 = 24px | 4 + 4 = 8px |
| A wrapped row | 96px | 12 + 32 + 4 + 32 + 12 = 92px |

The gap between columns stays 8px, so the same rows wrap as today. The buttons stay on the right edge.

Only setting the row gap to 0 is simpler, but leaves 16px plus the space inside the buttons, and the buttons still touch the edge. A negative margin on the buttons would cover a part of the trigger.

## 2. The area to tap

With the smaller padding the trigger is 32px high. On a phone it gets an `::after` with `position: absolute; inset: 0`, and `.row` is its positioned ancestor, so a tap anywhere in the row outside the buttons opens the category. That area contains the present one. `.actions` gets `position: relative` and comes later in the document, so the buttons lie above it. The trigger itself must not be positioned. The panel is outside `.row` and is not covered.

From `media-m` up there is no `::after`.

## 3. Long names

A name can have 100 characters and no space. On a phone the names get `overflow-wrap: anywhere`, which also lowers the minimum width of the flex item, and the name in the trigger gets `text-align: start`, because a button centres its lines. Both are limited to the phone: the story keeps the desktop layout.

## 4. Subcategories

`.childRow` does not wrap today: the name is squeezed next to the buttons. On a phone it gets `flex-wrap: wrap` (whether a name wraps depends on the width of the labels: "Дохід (програмування)" wraps in Ukrainian and fits in English at 390px), a row gap of 0 and `padding-block: var(--spacing)`. The buttons are 32px high around a 20px line, so the text of a button is already about 8px below its name; the padding keeps the buttons nearer to their own name than to the next one.

`.childRow` uses `var(--spacing-1)`, which `metrics.scss` does not define (the scale starts at 2), so its padding is 0 today. A subcategory row with one line therefore grows from 32px to 40px on a phone. From `media-m` up the padding stays 0. Do not define the token here: about twenty other places would change.
