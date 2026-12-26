## ADDED Requirements

### Requirement: The currency field of the transaction form opens from the keyboard

ArrowDown, Enter and Space on the closed currency field of the transaction form SHALL open its list and highlight the chosen currency, or the first one when none is chosen. A click SHALL open the list without a highlight. The field SHALL say whether its list is open.

#### Scenario: The chosen currency is highlighted

- GIVEN the form of a new transaction in USD
- WHEN the user presses ArrowDown on the currency field
- THEN the list is open and USD is highlighted
- AND the field says that its list is open
