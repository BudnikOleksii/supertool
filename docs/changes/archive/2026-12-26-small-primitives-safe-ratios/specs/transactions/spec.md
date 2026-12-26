## ADDED Requirements

### Requirement: The placeholders of the transaction lists respect reduced motion

While the rows of the transaction list, of the view by category or of one category load, their placeholders SHALL NOT move for a user whose device asks for reduced motion, and SHALL still be visible. For every other user the placeholders SHALL pulse.

#### Scenario: The device asks for reduced motion

- GIVEN a device that asks for reduced motion
- WHEN one of these views shows the placeholders of its rows
- THEN the placeholders are visible at full opacity and are not animated

#### Scenario: The device does not ask for reduced motion

- GIVEN a device without that setting
- WHEN one of these views shows the placeholders of its rows
- THEN the placeholders pulse
