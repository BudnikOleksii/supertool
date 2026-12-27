## ADDED Requirements

### Requirement: Two starts of the API at the same moment both succeed

The API SHALL apply the migrations and seed the operator in one process at a time. A start that finds another one at work SHALL wait for it and then go on.

#### Scenario: Two starts on an empty database

- GIVEN an empty database
- WHEN two processes prepare it at the same moment
- THEN neither fails
- AND there is one operator, with its role, currency and finished onboarding, and each row of the seed once

#### Scenario: Two starts on a migrated database without an operator

- GIVEN a database with all migrations and no operator
- WHEN two processes prepare it at the same moment
- THEN neither fails
- AND there is one operator, with its role, currency and finished onboarding, and each row of the seed once

### Requirement: A start repairs a seed that was interrupted

A start SHALL complete an operator that an earlier start left without its credential account, role, currency or finished onboarding. It SHALL NOT change the password of an operator that has one. The transactions and categories of a seed SHALL be stored together or not at all.

#### Scenario: The operator has no credential account

- GIVEN an operator that was stored without its credential account
- WHEN the API starts
- THEN the operator can sign in with the configured password
- AND it has its role, currency and finished onboarding

#### Scenario: The operator has no role

- GIVEN an operator with its credential account, and without its role, currency and finished onboarding
- WHEN the API starts
- THEN the operator has all three

#### Scenario: The operator changed the password

- GIVEN an operator that changed its password
- WHEN the API starts
- THEN the operator can sign in with the changed password, and not with the configured one

#### Scenario: The seed is interrupted between its rows

- GIVEN a seed that lost its database connection after it had written categories
- WHEN the seed runs again
- THEN the interrupted run left no category and no transaction
- AND every row and category of the seed is stored once

### Requirement: The report of an import or a seed counts what that run did

The API SHALL log the report of an import or a seed only after its data is stored. The report SHALL count the transactions and categories that this run added.

#### Scenario: A run after an interrupted one

- GIVEN a seed that was interrupted after it had written categories
- WHEN the seed runs again
- THEN its report counts every transaction and category that is now stored

#### Scenario: A part of the data exists already

- GIVEN an account with some of the categories and rows of the seed
- WHEN the seed runs
- THEN its report counts only the categories and transactions that this run added, and the other rows as duplicates

#### Scenario: The data cannot be stored

- GIVEN a run whose commit fails
- WHEN it ends
- THEN no report is logged

### Requirement: The error of a failed import is the first one

An import SHALL send no further rows to the database after a statement failed, and the logged error SHALL be the one of that statement, not the `25P02` of a later one.

#### Scenario: A batch in the middle fails

- GIVEN a file with rows for three batches, whose second batch the database refuses
- WHEN the user imports it
- THEN the logged error has the code of that refusal
- AND the third batch is not sent
- AND no row of the file is stored
