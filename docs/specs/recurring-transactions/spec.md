# Recurring transactions

## Purpose

A user describes a repeating transaction once, and the system knows its dates. This description is called a rule. The system creates the transaction of each date by itself, until the user pauses the rule or no date is left. The page "Recurring" shows the rules, and the user creates and edits them in a form. From the list the user also pauses, resumes and deletes them, one by one or several at once.

## Requirements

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

The system SHALL calculate the next date of a rule for the day of the request: the nearest date from today on, today included, for which the rule has not created a transaction yet. A start date in the past SHALL only set the rhythm. The end date SHALL be the last day on which a date can fall; a rule without an end date SHALL have no end. A rule with no such date left SHALL have the next date `null`, and so SHALL a paused rule.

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

#### Scenario: The rule is paused

- GIVEN a paused daily rule without an end date
- WHEN it is read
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

- GIVEN a daily rule from 2026-01-01 that has not created a transaction for 2026-12-31 or later, and the moment 2026-12-31T22:30:00Z
- WHEN the rule is read from an API with the time zone `Europe/Kyiv` and from one with `America/New_York`
- THEN its next date is 2027-01-01 in the first and 2026-12-31 in the second

### Requirement: The transaction of a date is created by itself

While the API runs, the system SHALL create a transaction for each date of an active rule at most five minutes after that day has begun in the configured time zone. The transaction SHALL have that date and the type, amount, currency, category and note that the rule has at the moment of the creation. No user SHALL have to confirm it.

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

When the API starts, the system SHALL create one transaction for each date of an active rule that has passed without one, with that date, without waiting for a request. The first day that counts SHALL be the day on which the rule was stored or, when it is later, the day of its last change or resume, in the configured time zone, that day included. A date before that day SHALL never be created, whatever the start date is.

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

#### Scenario: The API starts during and after a pause

- GIVEN a daily rule that is paused on 2026-12-28, after the transaction of that day
- WHEN the API starts on 2026-12-31, the user resumes the rule on 2027-01-02, and the API starts again on 2027-01-03
- THEN the first start creates nothing
- AND the rule has exactly the transactions of 2026-12-28, 2027-01-02 and 2027-01-03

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

The system SHALL answer `GET /api/v1/recurring-transactions` with a page of the rules of the signed-in user and their total: the nearest next date first, rules without a next date last, and rules that are equal in this in a fixed order. With the optional query `status` (`active`, `paused` or `finished`) the page and the total SHALL count only the rules with this status on the day of the request. `GET /api/v1/recurring-transactions/:id` SHALL answer with one rule, and with 404 for an unknown rule or one of another user. Every endpoint of recurring transactions SHALL answer 401 without a session.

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
- WHEN the client reads a rule with U+0000 in its id, or the list with `page=0`, `limit=101` or an unknown `status`
- THEN the response is 400 with the error code `VALIDATION_ERROR`

#### Scenario: No session

- GIVEN a client without a session
- WHEN it stores, reads, changes, pauses, resumes or deletes a rule, reads the list or sends a bulk delete
- THEN the response is 401

#### Scenario: The list is filtered by a status

- GIVEN a user with several active rules, a paused and a finished one
- WHEN the user reads all pages with each status
- THEN each list holds exactly the rules with this status, in the order of the list
- AND the total is their number

#### Scenario: No rule has the status

- GIVEN a user with only active rules
- WHEN the user reads the list with `status=paused`
- THEN the response is 200 with no rules and the total 0

### Requirement: A user changes a recurring transaction

The system SHALL store a full set of values for a rule of the signed-in user on `PATCH /api/v1/recurring-transactions/:id` and answer 200 with the rule, its category and its new next date. A request without `note` SHALL store an empty note, and one without `endDate` SHALL store a rule without an end. A value that is not valid SHALL be answered as for a new rule: 400 with the name of the field, 404 for a category that is not one of the user's, and 422 with `details.reason` `CATEGORY_TYPE_MISMATCH` for a category of the other type. An unknown rule or one of another user SHALL be answered with 404, before the category is checked. A refused change SHALL leave the rule as it is.

#### Scenario: Every value is changed

- GIVEN a user with a rule and a category of the other type
- WHEN the user changes all values of the rule, its type and its category included
- THEN the response is 200 with the new values, the amount as a string, the new category and the new next date
- AND a read of the rule gives the same answer

#### Scenario: The note and the end date are left out

- GIVEN a rule with a note and an end date
- WHEN the user sends a change without `note` and `endDate`
- THEN the response is 200 with `note: ""` and `endDate: null`

#### Scenario: A value of the change is not valid

- GIVEN a rule
- WHEN the user sends a change with a value that a new rule could not have, with an unknown category, or with a category of the other type
- THEN the response is 400 with the code `VALIDATION_ERROR`, 404 with `NOT_FOUND`, or 422 with the reason `CATEGORY_TYPE_MISMATCH`
- AND the rule is unchanged

#### Scenario: A change of a rule of another user

- GIVEN a rule of another user
- WHEN the user sends a change of it
- THEN the response is 404 with the error code `NOT_FOUND`, and the rule is unchanged

### Requirement: A change acts on the dates from today on

After a change of a rule that is not paused the next date SHALL be the nearest date of the changed rule from today on for which the rule has not created a transaction yet. When today is a date of such a rule, today's transaction SHALL exist once the request is answered, unless the rule has already created today's, also when the user has deleted that one. A change SHALL be able to leave the rule without a next date; the rule then creates nothing until another change gives it one. A date of the changed rule before the day of the change SHALL never be created. A change of a paused rule SHALL keep the pause and create no transaction. A change that gives a finished rule new dates SHALL make it active, or paused when it was paused before.

#### Scenario: Today is a date of the changed rule

- GIVEN a rule without a transaction, whose next date is in the future
- WHEN the user changes it on 2026-12-28 to a monthly rule from 2020-12-28
- THEN the response has the next date 2027-01-28
- AND the transaction of 2026-12-28 exists with the new values

#### Scenario: The rhythm is changed

- GIVEN a monthly rule from 2026-12-05 that has created the transaction of 2027-01-05
- WHEN the user changes its start date to 2026-12-10 on 2027-01-15
- THEN the next date is 2027-02-10, and no transaction of 2027-01-10 is ever created

#### Scenario: Today's transaction is already created

- GIVEN a daily rule that has created today's transaction, which the user may have deleted since
- WHEN the user changes the rule on the same day
- THEN no other transaction is created for today, and the next date is tomorrow

#### Scenario: A change leaves no date

- GIVEN a daily rule
- WHEN the user changes its end date to a day in the past
- THEN the response is 200 with the next date `null`, and the rule creates nothing more

#### Scenario: A finished rule gets a later end date

- GIVEN a daily rule whose last created transaction is the one of 2026-12-28, and which has no next date since then
- WHEN the user changes its end date to 2027-01-10 on 2027-01-05
- THEN the transaction of 2027-01-05 is created, and the next date is 2027-01-06
- AND no transaction is created for the dates from 2026-12-29 to 2027-01-04

#### Scenario: A paused rule is changed

- GIVEN a paused rule
- WHEN the user changes it to a rule for which today is a date
- THEN the response is 200 with the status `paused` and the next date `null`, and no transaction is created

#### Scenario: A finished rule gets new dates

- GIVEN two finished rules, one of them paused before it was finished
- WHEN the user gives both a later end date
- THEN the first is `active` and the second is `paused`

### Requirement: Every recurring transaction has a status

Each answer with a rule SHALL hold its status on the day of the request: `finished` when the rule has no date left, otherwise `paused` when it is paused, otherwise `active`. A rule has no date left when none of its dates from today on is without a created transaction, and, for a rule that is not paused, no earlier date waits to be created. The status SHALL follow the day without any request that changes the rule, and the filter of the list SHALL use the same status.

#### Scenario: The end date of a paused rule passes

- GIVEN a paused daily rule with the end date 2027-01-05 that has not created the transaction of that day
- WHEN it is read, by its id and through the filter, on 2027-01-05 and on 2027-01-06
- THEN it is `paused` on the first day and `finished` on the second

#### Scenario: The last date comes before the end date

- GIVEN a paused monthly rule from 2026-12-28 with the end date 2027-02-10
- WHEN it is read on 2027-01-29
- THEN it is `finished`

#### Scenario: The end date of a paused rule becomes today

- GIVEN two paused daily rules, of which only the first has created today's transaction
- WHEN the user changes the end date of both to today
- THEN the first is `finished` and the second is `paused`

#### Scenario: The last date waits to be created

- GIVEN an active daily rule with the end date 2026-12-29 whose transaction of that day is not created yet
- WHEN it is read on 2026-12-30, before and after the creation
- THEN it is `active` before and `finished` after

### Requirement: A user pauses a recurring transaction

The system SHALL pause an active rule of the signed-in user on `POST /api/v1/recurring-transactions/:id/pause` and answer 200 with it. A paused rule SHALL create no transaction, and none of its dates is due. A date that is due but not created yet at the moment of the pause SHALL be created first; when that was the last date of the rule, the answer SHALL be 200 with the finished rule, and the rule is not paused. When the transaction cannot be created, the request SHALL fail with 500, create nothing and leave the rule active. A pause of a paused rule SHALL change nothing and answer 200 with it. A rule that was finished before the request SHALL be answered with 409 and the code `CONFLICT`, and an unknown rule or one of another user with 404; neither SHALL change anything.

#### Scenario: An active rule is paused

- GIVEN a daily rule that has created today's transaction
- WHEN the user pauses it
- THEN the response is 200 with the status `paused` and the next date `null`
- AND no transaction is created on the next days

#### Scenario: A pause with due dates

- GIVEN a daily rule whose transactions of yesterday and today are not created yet
- WHEN the user pauses it
- THEN both transactions exist, and the rule is `paused`

#### Scenario: A pause creates the last date

- GIVEN a daily rule with the end date today whose transaction of today is not created yet
- WHEN the user pauses it
- THEN the transaction exists, and the response is 200 with the status `finished`
- AND a later change that gives the rule new dates makes it `active`

#### Scenario: The due transaction of a pause cannot be created

- GIVEN a rule with a due date, and a database that refuses the transaction
- WHEN the user pauses it
- THEN the response is 500, no transaction is created, and the rule is `active`
- AND the same request succeeds when the database accepts the transaction

#### Scenario: The background work runs at the moment of the pause

- GIVEN a rule with due dates
- WHEN the user pauses it while the system creates its due transactions
- THEN each due date has exactly one transaction, and the rule is `paused`

#### Scenario: A pause that is not possible

- GIVEN a paused rule, a finished rule and a rule of another user
- WHEN the user pauses each of them
- THEN the responses are 200 with the unchanged rule, 409 with the code `CONFLICT`, and 404 with the code `NOT_FOUND`
- AND no rule is changed

### Requirement: A user resumes a recurring transaction

The system SHALL make a paused rule of the signed-in user active on `POST /api/v1/recurring-transactions/:id/resume` and answer 200 with it. Its next date SHALL be the nearest date from today on for which it has not created a transaction, in the rhythm of its start date. No date between the pause and today SHALL ever be created. When today is a date of the rule, today's transaction SHALL exist once the request is answered, unless the rule has already created it, also when the user has deleted that one; when that was its last date, the answer SHALL hold the finished rule. When the transaction cannot be created, the request SHALL fail with 500 and leave the rule paused. A resume of an active rule SHALL change nothing and answer 200 with it. A rule that was finished before the request SHALL be answered with 409 and the code `CONFLICT`, and an unknown rule or one of another user with 404; neither SHALL change anything.

#### Scenario: The rhythm stays after a pause

- GIVEN a rule every 2 weeks from 2026-12-28 that is paused on 2026-12-30
- WHEN the user resumes it on 2027-01-20
- THEN the response is 200 with the status `active` and the next date 2027-01-25
- AND no transaction of 2027-01-11 is ever created

#### Scenario: Today is a date of the resumed rule

- GIVEN a daily rule that is paused on 2026-12-28, after the transaction of that day
- WHEN the user resumes it on 2027-01-05
- THEN the transaction of 2027-01-05 exists and is the only new one, and the next date is 2027-01-06

#### Scenario: Today is the last date of the resumed rule

- GIVEN a paused daily rule with the end date today that has not created today's transaction
- WHEN the user resumes it
- THEN today's transaction exists, and the response is 200 with the status `finished`

#### Scenario: A pause and a resume on one day

- GIVEN a daily rule that has created today's transaction, which the user may have deleted since
- WHEN the user pauses and resumes the rule on the same day
- THEN no other transaction is created for today, and the next date is tomorrow

#### Scenario: Today's transaction of a resume cannot be created

- GIVEN a paused rule for which today is a date, and a database that refuses the transaction
- WHEN the user resumes it
- THEN the response is 500, no transaction is created, and the rule is `paused`

#### Scenario: A resume that is not possible

- GIVEN an active rule, a finished rule and a rule of another user
- WHEN the user resumes each of them
- THEN the responses are 200 with the unchanged rule, 409 with the code `CONFLICT`, and 404 with the code `NOT_FOUND`
- AND no rule is changed

### Requirement: Due dates come before a change or a delete

When a date of a rule is due but not created yet at the moment of a change or a delete, the system SHALL create its transaction first, with the values before the change. When that fails, the request SHALL fail with 500, and SHALL change or delete no rule and create no transaction; for a bulk delete this holds for all its rules. The same request SHALL succeed once the cause is gone. A date SHALL be created once, also when the system creates the due transactions at the same moment.

#### Scenario: A change with due dates

- GIVEN a daily rule whose transactions of yesterday and today are not created yet
- WHEN the user changes its amount, category and note
- THEN both transactions exist with the old values, and the next date is tomorrow

#### Scenario: A delete with due dates

- GIVEN rules whose transactions of yesterday and today are not created yet
- WHEN the user deletes one of them, or several at once
- THEN the transactions exist, and the rules are gone

#### Scenario: A due transaction cannot be created

- GIVEN three rules with a due date, and a database that refuses the transaction of the second
- WHEN the user changes the second, deletes it, or deletes all three at once
- THEN the response is 500, all three rules are unchanged, and no transaction is created
- AND the same request succeeds when the database accepts the transaction

#### Scenario: The background work runs at the same moment

- GIVEN a rule with due dates
- WHEN the user changes or deletes it while the system creates its due transactions
- THEN the request succeeds, and each due date has exactly one transaction

### Requirement: A user deletes a recurring transaction

The system SHALL delete a rule of the signed-in user on `DELETE /api/v1/recurring-transactions/:id` and answer 204, and 404 for an unknown rule or one of another user. A deleted rule SHALL create no more transactions.

#### Scenario: A rule is deleted

- GIVEN a rule with created transactions
- WHEN the user deletes it
- THEN the response is 204, and a read of the rule is answered with 404
- AND no new transaction appears on its later dates

#### Scenario: A delete of a rule of another user

- GIVEN a rule of another user
- WHEN the user deletes it
- THEN the response is 404 with the error code `NOT_FOUND`, and the rule still exists

### Requirement: A user deletes several recurring transactions at once

The system SHALL delete the rules with the given ids on `POST /api/v1/recurring-transactions/bulk-delete` and answer 200 with the number of deleted rules and a list of the ids that were not found, each with the reason `NOT_FOUND`. A rule of another user SHALL be in that list and SHALL NOT be changed. A request without ids, with more than 100, or with one id twice SHALL be answered with 400, and nothing SHALL be deleted.

#### Scenario: Some ids are not found

- GIVEN a user with three rules, and a rule of another user
- WHEN the user deletes two of the own rules, the foreign one and an unknown id
- THEN the response is 200 with the number 2 and the foreign and the unknown id as not found
- AND the third rule and the foreign rule are unchanged

#### Scenario: The number of ids is not allowed

- GIVEN a user with a rule
- WHEN the user sends no id, 101 ids or one id twice
- THEN the response is 400 with the error code `VALIDATION_ERROR`, and the rule still exists

#### Scenario: The highest number of ids

- GIVEN a user with a rule
- WHEN the user sends 100 ids, the one of the rule among them
- THEN the response is 200 with the number 1 and 99 ids as not found

### Requirement: Created transactions stay after a change or a delete of their rule

A change or a delete of a rule SHALL NOT change or delete the transactions that the rule has created before.

#### Scenario: The rule is changed and then deleted

- GIVEN a rule with created transactions, one of them changed by the user
- WHEN the user changes every value of the rule and later deletes it
- THEN these transactions have the same values as before

### Requirement: Deleting an account deletes its recurring transactions

The system SHALL delete the rules of a user together with the account, and SHALL leave the rules of other users as they are.

#### Scenario: An account with a rule is deleted

- GIVEN two users who each have a rule
- WHEN one of them deletes the account
- THEN the response is 204 and that user has no rule
- AND the rule of the other user is unchanged

### Requirement: The page "Recurring" lists the recurring transactions

The entry "Recurring" of the sidebar SHALL be a link to `/transactions/recurring`, and SHALL be marked as the current page there. The page SHALL show the rules of the user in the order of the API, at most 50 at a time. Each row SHALL show the amount with its currency, the type, the category with its parent, the note, the interval in words and the status. It SHALL show the next date and the end date only when the rule has them. The page SHALL offer a button for a new recurring transaction, also when the list is empty, and every row SHALL offer "Edit" and "Delete". The row of an active rule SHALL also offer "Pause", the row of a paused rule "Resume", and the row of a finished rule neither. The actions SHALL be visible without a hover and work with the keyboard. Opening the page SHALL change nothing.

#### Scenario: The page is opened from the sidebar

- GIVEN a signed-in user on the dashboard
- WHEN the user opens the group "Transactions" and chooses "Recurring"
- THEN `/transactions/recurring` opens with the rules of the user, the nearest next date first
- AND "Recurring" is the only entry that is marked as the current page

#### Scenario: A rule with all values

- GIVEN an active rule every 2 weeks with a note, an end date and a category that has a parent
- WHEN the user looks at its row
- THEN the row shows the amount with its currency, the type, the parent and the category, the note, "every 2 weeks", the status, the next date and the end date

#### Scenario: A rule without a next date

- GIVEN a paused and a finished rule
- WHEN the user looks at their rows
- THEN each row shows its status and no next date

#### Scenario: The interval in words

- GIVEN rules every 1 month, every 2 weeks, every 5 weeks and every 21 days
- WHEN the user opens the page in English and in Ukrainian
- THEN they are "monthly", "every 2 weeks", "every 5 weeks" and "every 21 days" in English
- AND "щомісяця", "кожні 2 тижні", "кожні 5 тижнів" and "кожен 21 день" in Ukrainian

#### Scenario: The page on a phone

- GIVEN a rule whose note is one long word
- WHEN the user opens the page on a phone
- THEN the page does not scroll sideways, and the values and the actions of the row stay inside it

#### Scenario: The way to the form

- GIVEN a user on the page "Recurring", with rules of every status or without any
- WHEN the user looks at the page
- THEN it has a button that opens the form for a new recurring transaction
- AND every row has a link "Edit" that opens the form with this rule

#### Scenario: The actions of a row

- GIVEN an active, a paused and a finished rule
- WHEN the user looks at their rows
- THEN the active one offers "Pause", the paused one "Resume", and the finished one neither
- AND each of them offers "Edit" and "Delete"

### Requirement: The address of the page "Recurring" holds the status and the page

The page SHALL offer the filter all, active, paused and finished. The chosen status and the number of the page SHALL be in the address, so that a reload and a link show the same list. A change of the filter SHALL open the first page. A status in the address that is unknown SHALL count as all. When the list has more than 50 rules, the user SHALL be able to go to its other pages. A page after the last one SHALL lead to the last page with the same status.

#### Scenario: The list is filtered on the page

- GIVEN a user on the second page of the list
- WHEN the user chooses "Paused"
- THEN only the paused rules are shown, from the first page on, and the address holds the status
- AND a reload shows the same list

#### Scenario: The filter is taken away

- GIVEN a list that is filtered by a status
- WHEN the user chooses all statuses
- THEN all rules are shown and the address holds no status

#### Scenario: The status in the address is unknown

- GIVEN an address with the status `unknown`
- WHEN the user opens it
- THEN the page shows the rules of every status

#### Scenario: The user goes to the next page

- GIVEN a user with more than 50 rules
- WHEN the user goes to the next page
- THEN the rules after the first 50 are shown and the address holds the page

#### Scenario: The page in the address is after the last one

- GIVEN a user whose list has two pages
- WHEN the user opens page 9
- THEN the second page is shown

### Requirement: The page "Recurring" says why it shows no rules

Without a rule and without a filter the page SHALL say what recurring transactions are for. When a filter finds nothing, it SHALL say that no recurring transaction has this status. When the list cannot be read, the page SHALL say so and SHALL NOT show an empty list. An ended session SHALL lead to sign-in.

#### Scenario: The user has no rules

- GIVEN a user without rules
- WHEN the user opens the page
- THEN the page says what recurring transactions are for

#### Scenario: The filter finds nothing

- GIVEN a user without a paused rule
- WHEN the user chooses "Paused"
- THEN the page says that no recurring transaction has this status

#### Scenario: The list cannot be read

- GIVEN a user whose request for the rules fails
- WHEN the page opens
- THEN the page says that the recurring transactions could not be loaded
- AND it does not say that there are none

#### Scenario: The session has ended

- GIVEN a user whose session has ended
- WHEN the rules are read for the page
- THEN the sign-in page opens

### Requirement: A user describes a new recurring transaction in a form

The page `/transactions/recurring/new` SHALL show a form with the type, the amount, the currency, a category of the chosen type, an optional note, the start date, the interval, the step and an optional end date. It SHALL start as an expense in the default currency of the user, every 1 month from today, without an end date. "Today" is the day of the browser. The form SHALL say that a start date in the past creates no transactions for past dates. A change of the type SHALL clear a category of the other type. A user without a category SHALL see a link to a new category instead of the form.

#### Scenario: The start values

- GIVEN a user with the default currency UAH
- WHEN the user opens the form for a new recurring transaction
- THEN it has the type expense, the currency UAH, the interval month, the step 1, today as the start date and no end date
- AND it says that a start date in the past creates no transactions for past dates

#### Scenario: A rule that starts today

- GIVEN a user with an expense category and without rules
- WHEN the user types an amount, chooses the category and saves
- THEN the page "Recurring" shows the new rule
- AND the list of transactions holds the transaction of today

#### Scenario: The type is changed

- GIVEN a form with a chosen expense category
- WHEN the user changes the type to income
- THEN no category is chosen, and only income categories are offered

#### Scenario: The user has no category

- GIVEN a user without categories
- WHEN the user opens the form for a new recurring transaction
- THEN the page has a link to a new category and no form

### Requirement: A user edits a recurring transaction in a form

The page `/transactions/recurring/<id>/edit` SHALL show the same form with the values of the rule. It SHALL say that a change does not touch the transactions that were already created. For a rule that does not exist the page SHALL say so and SHALL show no form.

#### Scenario: A rule is edited

- GIVEN a rule every month that has created the transaction of today
- WHEN the user opens "Edit", changes the amount and sets the step to 2
- THEN the form had the values of the rule before the change
- AND the page "Recurring" shows the new amount and "every 2 months", and the transaction of today keeps the old amount

#### Scenario: The notes of the edit form

- GIVEN a user with a rule
- WHEN the user opens its edit form
- THEN it says that a start date in the past creates no transactions for past dates, and that a change does not touch the created transactions

#### Scenario: The rule does not exist

- GIVEN a user
- WHEN the user opens the edit page of an unknown rule
- THEN the page says that this recurring transaction does not exist, and offers a way back to the list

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

### Requirement: A failed save leads to the first wrong field of the recurring transaction form

When the user saves the form of a new or an edited recurring transaction with one or more wrong values, the system SHALL send nothing and SHALL move the focus to the first wrong field in the order of the screen: amount, currency, category, start date, step, end date. The list of the currency or of the category SHALL stay closed when its field gets the focus. An error that the server returns after the save SHALL be a general message under the form: it SHALL mark no field as invalid and SHALL move the focus to no field.

#### Scenario: The category and the end date are wrong

- GIVEN the form without a category and with an end date before the start date
- WHEN the user saves it
- THEN the focus is on the category
- AND no request is sent

#### Scenario: Every value is wrong

- GIVEN the form with a wrong amount, no currency, no category, a wrong start date, a wrong step and a wrong end date
- WHEN the user saves it
- THEN the focus is on the amount

#### Scenario: Only the category is missing

- GIVEN the form with every value except the category
- WHEN the user saves it, with the mouse or with the keyboard alone
- THEN the focus is on the category field and its list is closed

#### Scenario: Only the currency is missing

- GIVEN the form with every value except the currency
- WHEN the user saves it
- THEN the focus is on the currency field and its list is closed

#### Scenario: The server refuses the values

- GIVEN the form with valid values
- WHEN the save answers with an error
- THEN the form shows a general message
- AND no field is reported as invalid and the focus moves to no field

### Requirement: A wrong field of the recurring transaction form says why it is wrong

While a message is shown under the amount, the currency, the category, the start date, the step or the end date of the recurring transaction form, the system SHALL report this field to assistive technology as invalid, with the message as part of its description. When the message goes away, the field SHALL NOT be reported as invalid and SHALL NOT be described by the message. The start date SHALL always be described by its hint about past dates, and while it has a message, by the hint and the message. A message SHALL be announced as soon as it appears.

#### Scenario: A message is shown

- GIVEN the form with a wrong value in each of the six fields
- WHEN the user saves it
- THEN each of the six fields is reported as invalid and is described by its own message
- AND the description of the start date holds its hint and its message

#### Scenario: The value is corrected

- GIVEN the form with a message under a field after a failed save
- WHEN the user corrects the value of this field
- THEN the message is gone, and the field is not invalid and is not described by it

#### Scenario: The start date is corrected

- GIVEN the form with a message under the start date after a failed save
- WHEN the user corrects the start date
- THEN the start date is described by its hint alone

### Requirement: The currency and the category of the recurring transaction form say their name and their value

The accessible name of the currency field and of the category field of the recurring transaction form SHALL hold the name of the field and the text that the field shows: the chosen value, or the placeholder without a choice.

#### Scenario: A value is chosen

- GIVEN the form with the currency EUR and the main category "Taxi"
- WHEN a screen reader reads the two fields
- THEN their names are "Currency, EUR" and "Category, Taxi"

#### Scenario: Nothing is chosen

- GIVEN the form without a currency and a category
- WHEN a screen reader reads the two fields
- THEN their names are "Currency, Select a currency" and "Category, Select a category"

#### Scenario: The form in Ukrainian

- GIVEN the form in Ukrainian with the currency EUR
- WHEN a screen reader reads the currency field
- THEN its name is "Валюта, EUR"

### Requirement: The amount of the recurring transaction form accepts a comma as the decimal mark

The form of a new and of an edited recurring transaction SHALL accept a comma or a point as the decimal mark of the amount, in every locale, and SHALL save the same amount for both. The request SHALL hold the amount as a string with a point. An amount with more than one mark, or with more than two digits after the mark, SHALL be refused with the message of an amount that is not valid. The form SHALL NOT take a mark for a separator of thousands.

#### Scenario: A comma as the decimal mark

- GIVEN the form of a new or an edited recurring transaction, in English or in Ukrainian
- WHEN the user types the amount `12,5` or `12,50` and saves
- THEN the request holds the amount `"12.50"`, the same as for `12.5`

#### Scenario: A mark that could separate thousands

- GIVEN the form of a new or an edited recurring transaction
- WHEN the user types `1,234.50`, `1.234,50`, `1,2,3` or `1,234` as the amount and saves
- THEN the form asks for a positive amount with up to two decimals
- AND no request is sent

### Requirement: The amount hint of the recurring transaction form has the decimal mark of the language

The empty amount field of the form of a new and of an edited recurring transaction SHALL show the hint `0,00` in Ukrainian and `0.00` in English. The hint SHALL NOT limit what the user types: both marks are accepted in every language.

#### Scenario: The hint in Ukrainian

- GIVEN the recurring transaction form in Ukrainian
- WHEN the amount is empty
- THEN the field shows the hint `0,00`

#### Scenario: The hint in English

- GIVEN the recurring transaction form in English
- WHEN the amount is empty
- THEN the field shows the hint `0.00`

### Requirement: The form leads back to the place in the list

After a new rule is saved, the page "Recurring" SHALL open without a status filter, on the page that holds the rule. After an edit it SHALL open with the status filter that the list had when the form was opened, on the page that holds the rule now. When this filter hides the rule, or the list cannot be read after the save, the first page with the same filter SHALL open. "Cancel" SHALL lead to the filter and the page that the list had.

#### Scenario: A new rule is not on the first page

- GIVEN a user who opens the form from a filtered list, and whose new rule comes after 50 others
- WHEN the user saves it
- THEN the second page opens without a status filter

#### Scenario: An edit moves the rule to another page

- GIVEN the first page of the active rules
- WHEN the user edits one of them so that 50 active rules come before it
- THEN the second page of the active rules opens

#### Scenario: The filter hides the edited rule

- GIVEN a list that is filtered by "Active"
- WHEN the user edits a rule so that it is finished
- THEN the first page of the active rules opens

#### Scenario: The list cannot be read after the save

- GIVEN a list that is filtered by a status
- WHEN an edit is saved and the read of the list fails
- THEN the first page with the same status opens, and the change is stored

#### Scenario: The form is cancelled

- GIVEN a form that was opened from the second page of the paused rules
- WHEN the user chooses "Cancel"
- THEN the second page of the paused rules opens, and nothing is stored

### Requirement: The form tells why a recurring transaction was not saved

While a save runs, the button of the form SHALL be disabled. When the save fails, the form SHALL keep the typed values and show a message, or a link to sign-in when the session has ended. A new rule without a date from today on SHALL get a message that says so, and a category of the other type SHALL get one of its own. The message SHALL go away as soon as the user submits again.

#### Scenario: The save is running

- GIVEN a filled form
- WHEN the user saves and the answer is not there yet
- THEN the button is disabled

#### Scenario: The save fails

- GIVEN a filled form
- WHEN the save fails
- THEN a message says so, and the form has the typed values

#### Scenario: The new rule has no date left

- GIVEN a form with a start and an end date in the past
- WHEN the user saves
- THEN the message says that the rule has no date from today on

#### Scenario: The category has the other type

- GIVEN a filled form
- WHEN the API refuses the save because the category has the other type
- THEN the message says that the type of the category does not match

#### Scenario: The session has ended before the save

- GIVEN a user whose session has ended while the form was open
- WHEN the user saves
- THEN the form shows a link to sign-in and keeps the typed values

#### Scenario: The user submits again

- GIVEN a form with the message of a failed save
- WHEN the user submits again
- THEN the old message is gone before the answer comes

### Requirement: A save of the recurring transaction form without an answer can be tried again

When the save of a new or of an edited recurring transaction gets no answer, for example because the connection is lost, the page SHALL stay, and the form SHALL keep the typed values, show the general error message and enable its button again.

#### Scenario: The connection is lost while a new rule is saved

- GIVEN a filled form of a new rule and a lost connection
- WHEN the user saves
- THEN the form shows "Something went wrong. Please try again." and keeps the typed values
- AND its button is enabled

#### Scenario: The connection is lost while an edited rule is saved

- GIVEN the edit form of a rule with a changed amount, and a lost connection
- WHEN the user saves
- THEN the form shows the same message and keeps the changed amount
- AND its button is enabled

#### Scenario: The connection is back

- GIVEN the form of a new or an edited rule with the message of a save without an answer
- WHEN the connection is back and the user saves again
- THEN the rule is saved with the typed values and the list is shown

### Requirement: A user pauses and resumes a recurring transaction from its row

"Pause" and "Resume" in a row SHALL pause and resume the rule, and the list SHALL show the new status and the new next date without a reload. The status filter SHALL stay. When the filter still shows the rule, the page of the list that holds the rule now SHALL be shown. When the filter hides it, the rule SHALL leave the list, and the page SHALL stay while it still has rows; otherwise the last page SHALL be shown. When the list cannot be read after the change, the change SHALL stay and the user SHALL stay on the page.

#### Scenario: A rule is paused in the list

- GIVEN a list without a filter, with an active rule
- WHEN the user chooses "Pause" in its row
- THEN the row shows the status paused and no next date

#### Scenario: A rule is resumed in the list

- GIVEN a list without a filter, with a paused rule
- WHEN the user chooses "Resume" in its row
- THEN the row shows the status active and the new next date

#### Scenario: The filter hides the changed rule

- GIVEN a list that is filtered by "Active"
- WHEN the user pauses one of its rules
- THEN the rule leaves the list, and the filter stays

#### Scenario: The filter hides the last rule of the last page

- GIVEN the second and last page of the active rules, with one rule
- WHEN the user pauses it
- THEN the first page of the active rules is shown

#### Scenario: A pause moves the rule to another page

- GIVEN the first page of a list without a filter that has 51 active rules
- WHEN the user pauses one of its rules
- THEN the second page is shown, with the paused rule

#### Scenario: A pause creates the last date of the rule

- GIVEN a list that is filtered by "Active", and a rule whose last date is due but not created yet
- WHEN the user pauses it and the answer is a finished rule
- THEN the rule leaves the list, and the filter stays

#### Scenario: The list cannot be read after a pause

- GIVEN the second page of the list
- WHEN a pause succeeds and the read of the list fails
- THEN the user stays on the second page, and the rule is paused

### Requirement: The row tells why a pause or a resume failed

While a pause or a resume runs, its button SHALL be disabled. When it fails, the row SHALL keep its values and show a message, or a link to sign-in when the session has ended. A request that gets no answer, for example because the connection is lost, SHALL count as failed, and the page SHALL stay. A rule that no longer exists and a rule that is already finished SHALL each get a message that says so. The message SHALL go away as soon as the user presses the button again.

#### Scenario: The pause is running

- GIVEN the row of an active rule
- WHEN the user chooses "Pause" and the answer is not there yet
- THEN the button is disabled

#### Scenario: The pause or the resume fails

- GIVEN the row of an active or a paused rule
- WHEN its pause or resume fails
- THEN the row shows a message and the same status and next date as before, and the button can be pressed again

#### Scenario: The connection is lost during a pause or a resume

- GIVEN the row of an active or a paused rule and a lost connection
- WHEN the user chooses "Pause" or "Resume"
- THEN the page stays, and the row keeps its status and shows a message
- AND when the connection is back, the user can press the button again and the status changes

#### Scenario: The session has ended before the pause

- GIVEN a user whose session has ended while the list was open
- WHEN the user chooses "Pause" or "Resume"
- THEN the row shows a link to sign-in

#### Scenario: The rule was deleted in another tab

- GIVEN a list with a rule that was deleted in another tab
- WHEN the user chooses "Pause" or "Resume" in its row
- THEN the message says that the recurring transaction no longer exists

#### Scenario: The rule is finished in the meantime

- GIVEN a list that shows a rule as active or paused, and the rule is finished by now
- WHEN the user chooses "Pause" or "Resume"
- THEN the message says that the recurring transaction is already finished

#### Scenario: The user tries again

- GIVEN a row with the message of a failed pause
- WHEN the user chooses "Pause" again
- THEN the old message is gone before the answer comes

### Requirement: A user deletes a recurring transaction from its row

"Delete" in a row SHALL ask for a confirmation that names the amount and the interval of the rule and says that the transactions already created stay. "Cancel" SHALL delete nothing. After a confirmed delete the rule SHALL be gone from the list. The status filter SHALL stay, and so SHALL the page while it still has rows; otherwise the last page SHALL be shown.

#### Scenario: A rule is deleted from the list

- GIVEN a monthly rule that has created the transaction of today
- WHEN the user chooses "Delete" in its row and confirms
- THEN the confirmation named the amount and "monthly" and said that the created transactions stay
- AND the rule is gone from the list, and the transaction of today is still in the list of transactions

#### Scenario: The delete is cancelled

- GIVEN the open confirmation of a rule
- WHEN the user chooses "Cancel"
- THEN the dialog closes, and the rule is still in the list

#### Scenario: The page still has rows after the delete

- GIVEN the second page of the active rules, with two rules
- WHEN the user deletes one of them
- THEN the second page of the active rules is still shown

#### Scenario: The last rule of the last page is deleted

- GIVEN the second and last page of the paused rules, with one rule
- WHEN the user deletes it
- THEN the first page of the paused rules is shown

### Requirement: The confirmation tells why a recurring transaction was not deleted

The confirmation SHALL NOT close while the delete runs. When the delete fails, it SHALL stay open with a message, or with a link to sign-in when the session has ended. A request that gets no answer, for example because the connection is lost, SHALL count as failed, and the page SHALL stay. A rule that no longer exists SHALL get a message that says so. The message SHALL go away when the user confirms again and when the dialog is opened again.

#### Scenario: The delete is running

- GIVEN a confirmed delete whose answer is not there yet
- WHEN the user presses Escape or "Cancel"
- THEN the dialog stays open

#### Scenario: The delete fails

- GIVEN the open confirmation of a rule
- WHEN the user confirms and the delete fails
- THEN the dialog stays open with a message, and the rule is still in the list

#### Scenario: The connection is lost during the delete

- GIVEN the open confirmation of a rule and a lost connection
- WHEN the user confirms
- THEN the page stays, and the dialog stays open with a message
- AND when the connection is back, the user can confirm again and the rule is deleted

#### Scenario: The session has ended before the delete

- GIVEN a user whose session has ended while the list was open
- WHEN the user confirms a delete
- THEN the dialog stays open with a link to sign-in

#### Scenario: The deleted rule no longer exists

- GIVEN a list with a rule that was deleted in another tab
- WHEN the user confirms its delete
- THEN the dialog stays open and says that the recurring transaction no longer exists

#### Scenario: The message goes away

- GIVEN a dialog with the message of a failed delete
- WHEN the user confirms again, or closes the dialog and opens it again
- THEN the old message is gone

### Requirement: A user selects recurring transactions in the list

Every row of the page "Recurring" SHALL have a checkbox. While at least one row is selected, a bar SHALL show the number of selected rules and SHALL offer to select or deselect all rows of the page, to clear the selection and to delete. The selection SHALL hold only rows that the page shows, and at most 100. The checkboxes and the bar SHALL work with the keyboard and SHALL fit a phone.

#### Scenario: The bar follows the selection

- GIVEN a list of rules without a selected row
- WHEN the user selects two rows and then clears the selection
- THEN the bar appears with the number 2, and is gone after the clear
- AND no row is selected

#### Scenario: All rows of the page are selected and deselected

- GIVEN a page with one selected row
- WHEN the user chooses to select all, and then to deselect all
- THEN first every row of the page is selected, and then none

#### Scenario: A selected rule leaves the list

- GIVEN two selected rows
- WHEN one of the rules leaves the list, for example with its own button "Delete"
- THEN the bar shows the number 1, and a bulk delete deletes only the other rule

#### Scenario: The selection has a limit

- GIVEN 100 selected rules
- WHEN one more is selected
- THEN it is not selected, and a message names the limit

#### Scenario: The rows are selected with the keyboard

- GIVEN a list of rules
- WHEN the user selects two rows and chooses "Delete" in the bar with the keyboard alone
- THEN the confirmation for two rules opens

#### Scenario: The selection on a phone

- GIVEN the list on a phone, in English or in Ukrainian
- WHEN the user selects a row
- THEN the page does not scroll sideways, the checkbox is inside its row, and the bar with its buttons is inside the screen

### Requirement: A user deletes the selected recurring transactions

"Delete" in the bar SHALL ask for a confirmation that names the number of rules and says that the transactions already created stay. "Cancel" SHALL delete nothing and keep the selection. After a confirmed delete the rules SHALL be gone from the list and nothing SHALL be selected. The status filter SHALL stay, and so SHALL the page while it still has rows; otherwise the last page SHALL be shown. When the list cannot be read after the delete, the delete SHALL count as done. A delete of no rule or of more than 100 SHALL NOT be sent to the API.

#### Scenario: Two of three rules are deleted

- GIVEN a list that is filtered by "Active", with three rules that have each created the transaction of today
- WHEN the user selects two of them, chooses "Delete" and confirms
- THEN the confirmation named two rules and said that the created transactions stay
- AND only the third rule is in the list, nothing is selected, and the filter stays
- AND the three transactions of today are still in the list of transactions

#### Scenario: The bulk delete is cancelled

- GIVEN the open confirmation for two selected rules
- WHEN the user chooses "Cancel"
- THEN the dialog closes, nothing is deleted, and both rows are still selected

#### Scenario: The page still has rows after the bulk delete

- GIVEN the second page of the active rules, with three rules
- WHEN the user deletes two of them at once
- THEN the second page of the active rules is still shown

#### Scenario: All rows of the last page are deleted at once

- GIVEN the second and last page of the active rules
- WHEN the user selects all its rows and deletes them
- THEN the first page of the active rules is shown

#### Scenario: The number of rules is not allowed

- GIVEN a delete of no rule or of 101 rules
- WHEN it is requested from the page
- THEN it is refused, and the API gets no request

### Requirement: The bulk delete of recurring transactions says what it did not delete

When some of the selected rules no longer exist, the dialog SHALL close and a message SHALL say how many rules were deleted and how many were not. This message SHALL be visible also when the page has changed or the list has become empty through the delete, and SHALL go away when the user opens the confirmation again, clears the selection or changes the status filter; a change of the page by hand SHALL leave it. When none was deleted, the dialog SHALL stay open and say so, and the list SHALL be read again when the user closes it. In both cases nothing SHALL stay selected. The dialog SHALL NOT close while the delete runs. When the request fails, the dialog SHALL stay open with a message, or with a link to sign-in when the session has ended, and the rows SHALL stay selected. A message in the dialog SHALL go away when the user confirms again, before the answer comes, and when the dialog is opened again. When the dialog stays open after a bulk delete that failed, the focus SHALL be on its confirm button again, unless the user moved it in the meantime.

#### Scenario: Some rules no longer exist

- GIVEN two selected rules, the only ones of the list, one of them deleted in another tab
- WHEN the user confirms the delete
- THEN the dialog closes, and a message says that one was deleted and one was not
- AND the message is visible above the text that there are no rules

#### Scenario: The message stays when the page changes

- GIVEN the last page, on which all rules are selected and one of them no longer exists
- WHEN the user confirms the delete and the page before is shown
- THEN the message with both numbers is still there

#### Scenario: The status filter is changed after a message

- GIVEN a list with the message of a bulk delete
- WHEN the user chooses another status
- THEN the message is gone

#### Scenario: None of the rules exists

- GIVEN two selected rules that were both deleted in another tab
- WHEN the user confirms the delete, and then closes the dialog
- THEN the dialog stayed open and said that none was deleted, and no row was selected
- AND the list is read again after the close

#### Scenario: The bulk delete is running

- GIVEN a confirmed bulk delete whose answer is not there yet
- WHEN the user presses Escape or "Cancel"
- THEN the dialog stays open

#### Scenario: The request of the bulk delete fails

- GIVEN the open confirmation for two selected rules
- WHEN the user confirms and the request fails, or the session has ended
- THEN the dialog stays open with a message, or with a link to sign-in
- AND both rows are still selected

#### Scenario: The message of the dialog goes away

- GIVEN the dialog with the message of a failed bulk delete
- WHEN the user confirms again, or closes the dialog and opens it again
- THEN the old message is gone

#### Scenario: The focus after a failed bulk delete

- GIVEN a bulk delete that the user confirmed with the keyboard
- WHEN it fails and the dialog stays open
- THEN the focus is on the confirm button

#### Scenario: The user moved the focus during the bulk delete

- GIVEN a confirmed bulk delete that has not been answered
- WHEN the user moves the focus to another element and the delete fails
- THEN the focus stays on that element
