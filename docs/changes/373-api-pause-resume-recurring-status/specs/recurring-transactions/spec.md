# Recurring transactions

## ADDED Requirements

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

## MODIFIED Requirements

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
