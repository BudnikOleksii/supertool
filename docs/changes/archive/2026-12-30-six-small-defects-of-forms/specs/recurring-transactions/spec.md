# Delta: recurring transactions

## MODIFIED Requirements

### Requirement: The form does not send a value that is not valid

The form SHALL show a message under each field whose value is not valid, and SHALL send nothing: an amount that is not positive or has more than two decimals, a missing currency or category, a step that is not a whole number from 1 to 99, a start date outside 1 January 2000 to 31 December of the next calendar year, an end date before the start date, and a date that is not complete. The messages SHALL appear when the user saves, and from then on follow each change of a value. A date that is typed only in part and is then cleared SHALL count as such a change: the end date is optional, so its message SHALL go away as soon as the field is empty. One case is left out: a mouse click on "Clear" in the date picker of Chromium, on a date typed only in part, is expected to tell the page nothing (concluded from a test with the keyboard, not tried with the mouse), so the message may stay until the next key in the field, the next change or the next save. Leaving a field SHALL neither show nor remove a message, so the button does not move under the pointer and the first click on it counts. The amount SHALL stay a string from the field to the request.

#### Scenario: A value is not valid

- GIVEN a form with one such value and otherwise valid ones
- WHEN the user saves
- THEN the message is under the field of this value, and no request is sent

#### Scenario: Several values are not valid

- GIVEN a form without a category and with an end date before the start date
- WHEN the user saves
- THEN both fields have a message

#### Scenario: The first click after a correction

- GIVEN a form whose only message is the one of the end date
- WHEN the user corrects the end date and clicks the button once, with the focus still in the field
- THEN the rule is saved

#### Scenario: The limits of the form

- GIVEN a form with the step 1 or 99, with a start date on the first or the last allowed day, or with an end date equal to the start date
- WHEN the user saves
- THEN the values are sent, with the amount as a string

#### Scenario: The end date is typed only in part

- GIVEN a form whose end date has a day but no year
- WHEN the user saves
- THEN the end date has a message, and no rule without an end is stored

#### Scenario: An end date with a message is cleared

- GIVEN a form whose end date has a message, because it is before the start date or typed only in part
- WHEN the user clears the end date, at once or one part after the other
- THEN the message is gone when the field is empty, with the focus still in the field
