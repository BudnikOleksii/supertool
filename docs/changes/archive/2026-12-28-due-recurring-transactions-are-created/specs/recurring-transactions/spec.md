# Recurring transactions

## ADDED Requirements

### Requirement: The transaction of a date is created by itself

While the API runs, the system SHALL create a transaction for each date of a rule at most five minutes after that day has begun in the configured time zone. The transaction SHALL have that date and the type, amount, currency, category and note that the rule has at the moment of the creation. No user SHALL have to confirm it.

#### Scenario: A date begins

- GIVEN a running API with the time zone `Europe/Kyiv` and a daily rule whose transaction for 2026-12-31 exists
- WHEN the time passes 2026-12-31T22:00:00Z
- THEN no transaction for 2027-01-01 is created before that moment
- AND at most five minutes after it the transaction exists, with the date 2027-01-01 and the values of the rule

#### Scenario: The category is deleted at the same moment

- GIVEN a rule whose transaction is being created
- WHEN the user deletes its category with a replacement at that moment
- THEN the category is deleted, and the created transaction and the rule are in the replacement

### Requirement: Missed dates are created when the API starts

When the API starts, the system SHALL create one transaction for each date of a rule that has passed without one, with that date, without waiting for a request. The first day that counts SHALL be the day on which the rule was stored, in the configured time zone, that day included. A date before that day SHALL never be created, whatever the start date is.

#### Scenario: The API was off over several dates

- GIVEN a monthly rule from 2027-01-31, stored on that day, and an API that was off from 2027-02-01
- WHEN the API starts on 2027-04-01
- THEN the rule has exactly the transactions of 2027-01-31, 2027-02-28 and 2027-03-31

#### Scenario: The start date is years ago

- GIVEN a monthly rule stored on 2026-12-28 with the start date 2020-01-05
- WHEN the API starts on 2027-01-04 and again on 2027-01-06
- THEN no transaction exists after the first start
- AND only the one of 2027-01-05 exists after the second

#### Scenario: A rule that never created a transaction

- GIVEN a daily rule stored on 2026-12-28 for which no transaction was ever created
- WHEN the API starts on 2026-12-30
- THEN the transactions of 2026-12-28, 2026-12-29 and 2026-12-30 exist

#### Scenario: The day of the storing follows the time zone

- GIVEN a daily rule from an earlier start date, stored at 2026-12-28T22:30:00Z, without transactions, and the time zone `Europe/Kyiv`
- WHEN the API starts on 2026-12-30
- THEN its first transaction has the date 2026-12-29

### Requirement: Each date of a rule is created exactly once

The system SHALL create each date of a rule once, also when the API stops in the middle of the work, when it restarts, and when two API processes do the work at the same moment. A created transaction and the new next date of its rule SHALL be stored together or not at all. A date SHALL NOT be created again after the user has changed or deleted its transaction.

#### Scenario: The work is interrupted

- GIVEN a rule with missed dates, whose transactions are written but not yet stored for good
- WHEN the connection to the database ends at that moment, and the work runs again later
- THEN the interrupted run leaves no transaction
- AND the later run creates one for each date

#### Scenario: Two processes at the same moment

- GIVEN a rule with three missed dates
- WHEN two API processes create its transactions at the same moment
- THEN exactly three transactions exist, one for each date

#### Scenario: The API starts twice on one day

- GIVEN a rule whose missed dates were created at a start
- WHEN the API starts again on the same day
- THEN no transaction is added

#### Scenario: The user changes or deletes a created transaction

- GIVEN a rule with two created transactions
- WHEN the user changes the amount and the date of one and deletes the other, and the API starts again
- THEN the first keeps the values of the user, and the second is not created again
- AND the rule is unchanged

### Requirement: A created transaction is an ordinary one

A transaction that a rule created SHALL be in the lists, in the numbers of the dashboard and in the export, and the user SHALL be able to change and delete it, like any other. The next read of the dashboard after the creation SHALL include it. Only when several API processes run, a process that did not take part in the creation MAY show its earlier numbers for at most five minutes.

#### Scenario: The dashboard was read before

- GIVEN a user who has just read the summary of the current month
- WHEN a rule creates an expense in this month and the user reads the summary again
- THEN the summary includes the new expense

#### Scenario: The dashboard was read before a rule is stored whose date is today

- GIVEN a user who has just read the summary of the current month
- WHEN the user stores an expense rule whose next date is today and reads the summary again
- THEN the summary includes the expense of today

#### Scenario: The dashboard is read during the creation

- GIVEN a read of the summary that began before the creation and ends after it
- WHEN the user reads the summary again
- THEN the numbers are calculated anew, not taken from the first read

#### Scenario: The transaction is listed, exported, changed and deleted

- GIVEN a transaction that a rule created
- WHEN the user reads the list and exports it
- THEN both hold the transaction
- AND a change and a delete of it succeed

### Requirement: A rule that fails does not stop the others

When the transactions of one rule cannot be created, the system SHALL still do the work for the other rules, SHALL log an error with the id of the rule, and SHALL try the rule again at the next check. The log line SHALL NOT hold the amount or the note of the rule. The API SHALL keep running.

#### Scenario: One of three rules fails

- GIVEN three rules with a due date, and a database that refuses the transaction of the second
- WHEN the work runs
- THEN the transactions of the first and the third exist, and the API answers requests
- AND the log holds an error with the id of the second rule, without its amount and its note

#### Scenario: The cause is gone

- GIVEN a rule whose transaction could not be created
- WHEN the next check runs and the database accepts the transaction
- THEN the transaction exists once

#### Scenario: The rules cannot be read

- GIVEN a running API
- WHEN a check cannot read the rules
- THEN the error is logged, the API keeps running, and the next check runs

### Requirement: Stopping the API ends the creation of transactions

When the API stops, the system SHALL finish or undo the work on the current rule, SHALL start no other, and SHALL leave no timer and no database connection open.

#### Scenario: The API stops during a check

- GIVEN an API that is creating the transactions of a rule
- WHEN it is stopped
- THEN the stop waits for this rule, and no other rule is started
- AND no timer is left

#### Scenario: The API stops between two checks

- GIVEN a running API
- WHEN it is stopped
- THEN the database has no open connection of the API

## MODIFIED Requirements

### Requirement: A user stores a recurring transaction

The system SHALL store a recurring transaction (a rule) of the signed-in user on `POST /api/v1/recurring-transactions` and answer 201 with it, its category and its next date. A rule has a type, an amount, a currency, a category, a start date, an interval (`day`, `week`, `month` or `year`), a step from 1 to 99, an optional note and an optional end date. The amount SHALL be a string in every answer. A rule without a note SHALL have an empty note, and one without an end date SHALL have the end date `null`. When today is a date of the rule, today's transaction SHALL exist once the request is answered; when it cannot be created, the request SHALL fail and store nothing. Otherwise storing a rule SHALL create no transaction.

#### Scenario: A rule with all values

- GIVEN a signed-in user with the expense category "Rent" under "Housing"
- WHEN the user stores an expense of `15000` UAH in "Rent" with a note, every 1 month from 2099-01-05 to 2099-12-05
- THEN the response is 201 with the stored values, the amount `"15000.00"`, the category "Rent", its parent "Housing" and the next date 2099-01-05
- AND the user has no new transaction

#### Scenario: A rule without a note and an end date

- GIVEN a signed-in user with an expense category
- WHEN the user stores a valid rule without `note` and `endDate`
- THEN the response is 201 with `note: ""` and `endDate: null`

#### Scenario: Today is a date of the new rule

- GIVEN a signed-in user on 2026-12-28
- WHEN the user stores a monthly rule with the start date 2020-12-28
- THEN the response is 201 with the next date 2027-01-28
- AND the rule has exactly one transaction, with the date 2026-12-28

#### Scenario: Today is the only date left

- GIVEN a signed-in user on 2026-12-28
- WHEN the user stores a monthly rule from 2020-12-28 with the end date 2026-12-28
- THEN the response is 201 with the next date `null`, and the transaction of 2026-12-28 exists

#### Scenario: Today's transaction cannot be created

- GIVEN a database that refuses the transaction
- WHEN the user stores a rule whose next date is today
- THEN the response is 500, and neither the rule nor a transaction is stored

### Requirement: The next date is the nearest date of the rule from today on

The system SHALL calculate the next date of a rule for the day of the request: the nearest date from today on, today included, for which the rule has not created a transaction yet. A start date in the past SHALL only set the rhythm. The end date SHALL be the last day on which a date can fall; a rule without an end date SHALL have no end. A rule with no such date left SHALL have the next date `null`.

#### Scenario: Today is a date of the rule

- GIVEN a monthly rule from 2026-01-05 that has not created the transaction of 2027-03-05 yet
- WHEN it is read on 2027-03-05
- THEN its next date is 2027-03-05

#### Scenario: Today's transaction is created

- GIVEN a monthly rule from 2026-01-05 that has created the transaction of 2027-03-05
- WHEN it is read on 2027-03-05
- THEN its next date is 2027-04-05

#### Scenario: The last transaction is created

- GIVEN a monthly rule from 2026-01-05 with the end date 2027-03-05 that has created the transaction of 2027-03-05
- WHEN it is read on 2027-03-05
- THEN its next date is `null`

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

### Requirement: Today is the current day in the configured time zone

The system SHALL take the current day in the time zone of its start-up configuration as today, whatever the time zone of the machine or of the client is.

#### Scenario: One moment in two time zones

- GIVEN a daily rule from 2026-01-01 that has not created a transaction for 2026-12-31 or later, and the moment 2026-12-31T22:30:00Z
- WHEN the rule is read from an API with the time zone `Europe/Kyiv` and from one with `America/New_York`
- THEN its next date is 2027-01-01 in the first and 2026-12-31 in the second
