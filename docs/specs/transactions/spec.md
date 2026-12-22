# Transactions

## Purpose

Adding, editing, finding and deleting the transactions of a signed-in user. This file holds the requirements added so far; the baseline requirements of the area are added by the ARCH-08 slice migrations.

## Requirements

### Requirement: The transaction form accepts only dates that a list can show

The form that creates or edits a transaction SHALL accept a date only from 1 January 2000 to 31 December of the next calendar year, the bounds of the month navigator. For a calendar date outside these bounds the system SHALL show a message under the date field that names them, SHALL save nothing and SHALL keep the typed values. The import of a file SHALL NOT apply these bounds.

#### Scenario: A new transaction with a date outside the bounds

- GIVEN the current year is 2026
- WHEN the user adds a transaction dated 2205-03-25
- THEN the form shows "Enter a date from January 2000 to December of next year."
- AND no transaction is created

#### Scenario: An edited transaction with a date outside the bounds

- GIVEN a user who edits a transaction
- WHEN the user changes its date to 1999-12-31 and saves
- THEN the form shows the same message and keeps the typed values
- AND the transaction is unchanged

#### Scenario: A date on the bounds

- GIVEN the current year is 2026
- WHEN the user enters the date 2000-01-01 or 2027-12-31
- THEN the date is accepted

#### Scenario: A value that is not a calendar date

- GIVEN the form of a transaction
- WHEN the date is empty or not a calendar date
- THEN the form shows only "Enter a valid date."
