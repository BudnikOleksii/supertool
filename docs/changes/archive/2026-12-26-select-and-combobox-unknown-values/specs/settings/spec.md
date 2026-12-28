## ADDED Requirements

### Requirement: The currency field of the profile form opens from the keyboard

ArrowDown, Enter and Space on the closed currency field of the profile form SHALL open its list and highlight the chosen currency, or the first one when none is chosen. A click SHALL open the list without a highlight. The field SHALL say whether its list is open.

#### Scenario: The default currency is highlighted

- GIVEN the profile form of a user with a default currency
- WHEN the user presses ArrowDown on the currency field
- THEN the list is open and the default currency is highlighted
- AND the field says that its list is open
