## MODIFIED Requirements

### Requirement: The person goes to another day

"Previous day", "Next day" and a date field SHALL open another day, and "Today", or a cleared date field, SHALL lead back. The day is `date` in the address, so it stays after a reload; these controls open today without a `date`. On today "Next day" SHALL be disabled, and the date field SHALL take no day after today. An address with a day in the future, before 2000-01-01 or that is not a date SHALL open today. Today SHALL come from the API, never from the clock of the browser.

#### Scenario: Yesterday

- GIVEN the diary shows today
- WHEN the person presses "Previous day", records food and reloads the page
- THEN the food is on yesterday, and today is as it was

#### Scenario: A day in the future

- GIVEN a signed-in person
- WHEN the person opens an address with the day 2999-01-01
- THEN the page shows today
