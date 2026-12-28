# Recurring transactions

## Purpose

A user describes a repeating transaction once, and the system knows its dates. This description is called a rule. No transaction is created from a rule yet, and no screen shows the rules.

## Requirements

### Requirement: A user stores a recurring transaction

The system SHALL store a recurring transaction (a rule) of the signed-in user on `POST /api/v1/recurring-transactions` and answer 201 with it, its category and its next date. A rule has a type, an amount, a currency, a category, a start date, an interval (`day`, `week`, `month` or `year`), a step from 1 to 99, an optional note and an optional end date. The amount SHALL be a string in every answer. A rule without a note SHALL have an empty note, and one without an end date SHALL have the end date `null`. Storing a rule SHALL create no transaction.

#### Scenario: A rule with all values

- GIVEN a signed-in user with the expense category "Rent" under "Housing"
- WHEN the user stores an expense of `15000` UAH in "Rent" with a note, every 1 month from 2099-01-05 to 2099-12-05
- THEN the response is 201 with the stored values, the amount `"15000.00"`, the category "Rent", its parent "Housing" and the next date 2099-01-05
- AND the user has no new transaction

#### Scenario: A rule without a note and an end date

- GIVEN a signed-in user with an expense category
- WHEN the user stores a valid rule without `note` and `endDate`
- THEN the response is 201 with `note: ""` and `endDate: null`

### Requirement: The next date is the nearest date of the rule from today on

The system SHALL calculate the next date of a rule for the day of the request, today included. A start date in the past SHALL only set the rhythm. The end date SHALL be the last day on which a date can fall; a rule without an end date SHALL have no end. A rule with no date left SHALL have the next date `null`.

#### Scenario: Today is a date of the rule

- GIVEN a monthly rule from 2026-01-05
- WHEN it is read on 2027-03-05
- THEN its next date is 2027-03-05

#### Scenario: The date of the rule has passed

- GIVEN a monthly rule from 2026-01-05
- WHEN it is read on 2027-03-06
- THEN its next date is 2027-04-05

#### Scenario: The start date is in the future

- GIVEN a rule whose start date is after today
- WHEN it is read
- THEN its next date is the start date

#### Scenario: The next date falls on the end date

- GIVEN a monthly rule from 2026-01-05 with the end date 2027-04-05
- WHEN it is read on 2027-03-06
- THEN its next date is 2027-04-05

#### Scenario: No date is left before the end date

- GIVEN a monthly rule from 2026-01-05 with the end date 2027-04-04
- WHEN it is read on 2027-03-06
- THEN its next date is `null`

### Requirement: The dates of a rule are counted from its start date

The dates of a rule SHALL be its start date and every N days, weeks, months or years after it, where N is the step. When a month does not have the day of the start date, the date SHALL be the last day of that month, and later months SHALL use the original day again.

#### Scenario: A step above one

- GIVEN a rule every 2 weeks from 2026-12-21
- WHEN it is read on 2026-12-22 and on 2027-01-05
- THEN its next date is 2027-01-04 and then 2027-01-18

#### Scenario: A monthly rule from the 31st

- GIVEN a monthly rule from 2027-01-31
- WHEN it is read on 2027-02-01 and on 2027-03-01
- THEN its next date is 2027-02-28 and then 2027-03-31

#### Scenario: A yearly rule from 29 February

- GIVEN a yearly rule from 2028-02-29
- WHEN it is read on 2028-03-01 and on 2031-03-01
- THEN its next date is 2029-02-28 and then 2032-02-29

### Requirement: Today is the current day in the configured time zone

The system SHALL take the current day in the time zone of its start-up configuration as today, whatever the time zone of the machine or of the client is.

#### Scenario: One moment in two time zones

- GIVEN a daily rule from 2026-01-01 and the moment 2026-12-31T22:30:00Z
- WHEN the rule is read from an API with the time zone `Europe/Kyiv` and from one with `America/New_York`
- THEN its next date is 2027-01-01 in the first and 2026-12-31 in the second

### Requirement: A recurring transaction with a value that is not valid is rejected

The system SHALL answer a request for a new rule with 400, the code `VALIDATION_ERROR` and a message that names the field, and SHALL store nothing, when the amount is not a positive string with at most two decimals, the type, the currency or the interval is unknown, the step is not a whole number from 1 to 99, a date is not a calendar date, the end date is before the start date or `null`, or a text holds the character U+0000.

#### Scenario: A value is not valid

- GIVEN a signed-in user with an expense category
- WHEN the user sends a rule with one such value and otherwise valid ones
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names the field
- AND no rule is stored

#### Scenario: The limits of the values

- GIVEN a signed-in user with an expense category
- WHEN the user sends a valid rule with the step 1 or 99, or with an end date equal to the start date
- THEN the values are accepted

### Requirement: A recurring transaction needs a matching category and a date that is left

The system SHALL answer a request for a new rule with 404 when the category is not one of the user's. It SHALL answer with 422 and the code `UNPROCESSABLE_ENTITY` when the category has the other type, with `details.reason` `CATEGORY_TYPE_MISMATCH`, and when the rule has no date from today on, with `details.reason` `NO_DATE_LEFT`. When several of these hold, the first in this order SHALL be the answer. Nothing SHALL be stored.

#### Scenario: The category is unknown

- GIVEN a signed-in user
- WHEN the user sends a valid rule with an unknown category or with one of another user
- THEN the response is 404 with the error code `NOT_FOUND`
- AND no rule is stored

#### Scenario: The category has the other type

- GIVEN a signed-in user with an income category
- WHEN the user sends an expense rule with that category
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY` and the reason `CATEGORY_TYPE_MISMATCH`
- AND no rule is stored

#### Scenario: The rule has no date left

- GIVEN a signed-in user with an expense category
- WHEN the user sends a rule from 2020-01-05 to 2020-12-05
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY` and the reason `NO_DATE_LEFT`
- AND no rule is stored

#### Scenario: Two reasons at once

- GIVEN a rule with a category of the other type and no date left
- WHEN the user sends it
- THEN the reason is `CATEGORY_TYPE_MISMATCH`

### Requirement: A user reads the recurring transactions

The system SHALL answer `GET /api/v1/recurring-transactions` with a page of the rules of the signed-in user and their total: the nearest next date first, rules without a next date last, and rules that are equal in this in a fixed order. `GET /api/v1/recurring-transactions/:id` SHALL answer with one rule, and with 404 for an unknown rule or one of another user. Every endpoint of recurring transactions SHALL answer 401 without a session.

#### Scenario: The pages hold every rule once

- GIVEN a user with rules on different next dates, on the same next date and without one
- WHEN the user reads all pages on one day
- THEN the rules come with the nearest next date first and those without one last
- AND every rule is on exactly one page, and each page has the total of all rules of the user

#### Scenario: A page after the last one

- GIVEN a user with one rule
- WHEN the user reads page 2
- THEN the response is 200 with no rules and the total 1

#### Scenario: One rule is read

- GIVEN a user with a stored rule
- WHEN the user reads it by its id
- THEN the response is 200 with the rule, its category and its next date

#### Scenario: A rule of another user

- GIVEN a rule of another user
- WHEN the user reads the list, and reads that rule by its id
- THEN the list does not hold it, and the second response is 404 with the error code `NOT_FOUND`

#### Scenario: A read with a value that is not valid

- GIVEN a signed-in user
- WHEN the client reads a rule with U+0000 in its id, or the list with `page=0` or `limit=101`
- THEN the response is 400 with the error code `VALIDATION_ERROR`

#### Scenario: No session

- GIVEN a client without a session
- WHEN it stores a rule, reads the list or reads one rule
- THEN the response is 401

### Requirement: Deleting an account deletes its recurring transactions

The system SHALL delete the rules of a user together with the account, and SHALL leave the rules of other users as they are.

#### Scenario: An account with a rule is deleted

- GIVEN two users who each have a rule
- WHEN one of them deletes the account
- THEN the response is 204 and that user has no rule
- AND the rule of the other user is unchanged
