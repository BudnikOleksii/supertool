## ADDED Requirements

### Requirement: The currency field of the currency step opens from the keyboard

ArrowDown, Enter and Space on the closed currency field of the currency step SHALL open its list and highlight the chosen currency, or the first one when none is chosen. A click SHALL open the list without a highlight. The field SHALL say whether its list is open.

#### Scenario: A currency is chosen with the keyboard alone

- GIVEN the currency step without a chosen currency
- WHEN the user presses ArrowDown on the currency field
- THEN the list is open and the first currency is highlighted
- AND the user can find a currency by typing, choose it with ArrowDown and Enter, and continue
