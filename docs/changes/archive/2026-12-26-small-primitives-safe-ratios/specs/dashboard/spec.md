## ADDED Requirements

### Requirement: The placeholders of the dashboard respect reduced motion

While the cards of the dashboard load, their placeholders SHALL NOT move for a user whose device asks for reduced motion, and SHALL still be visible. For every other user the placeholders SHALL pulse.

#### Scenario: The device asks for reduced motion

- GIVEN a device that asks for reduced motion
- WHEN the dashboard shows the placeholders of its cards
- THEN the placeholders are visible at full opacity and are not animated

#### Scenario: The device does not ask for reduced motion

- GIVEN a device without that setting
- WHEN the dashboard shows the placeholders of its cards
- THEN the placeholders pulse
