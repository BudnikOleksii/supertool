## ADDED Requirements

### Requirement: The placeholders of the category list respect reduced motion

While the rows of the category list load, their placeholders SHALL NOT move for a user whose device asks for reduced motion, and SHALL still be visible. For every other user the placeholders SHALL pulse.

#### Scenario: The device asks for reduced motion

- GIVEN a device that asks for reduced motion
- WHEN the categories page shows the placeholders of its rows
- THEN the placeholders are visible at full opacity and are not animated

#### Scenario: The device does not ask for reduced motion

- GIVEN a device without that setting
- WHEN the categories page shows the placeholders of its rows
- THEN the placeholders pulse
