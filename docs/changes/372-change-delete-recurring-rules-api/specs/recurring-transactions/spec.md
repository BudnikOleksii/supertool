# Recurring transactions

## ADDED Requirements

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

After a change the next date SHALL be the nearest date of the changed rule from today on for which the rule has not created a transaction yet. When today is a date of the changed rule, today's transaction SHALL exist once the request is answered, unless the rule has already created today's, also when the user has deleted that one. A change SHALL be able to leave the rule without a next date; the rule then creates nothing until another change gives it one. A date of the changed rule before the day of the change SHALL never be created.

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

## MODIFIED Requirements

### Requirement: Missed dates are created when the API starts

When the API starts, the system SHALL create one transaction for each date of a rule that has passed without one, with that date, without waiting for a request. The first day that counts SHALL be the day on which the rule was stored or, when it is later, the day of its last change, in the configured time zone, that day included. A date before that day SHALL never be created, whatever the start date is.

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
- WHEN it stores, reads, changes or deletes a rule, reads the list or sends a bulk delete
- THEN the response is 401
