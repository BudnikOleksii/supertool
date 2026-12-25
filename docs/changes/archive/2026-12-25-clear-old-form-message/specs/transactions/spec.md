# Transactions

## MODIFIED Requirements

### Requirement: The transaction form creates, copies and edits a transaction

The form SHALL ask for the type, a positive amount with at most two decimals, the currency, a category of the chosen type, the date and an optional note, and SHALL save nothing while a value is not valid. A new transaction SHALL start as an expense of today in the default currency of the user. A copy SHALL take every value of its source except the date, which SHALL be today. The edit form SHALL take every value of the transaction. While the form is being saved, its button SHALL be disabled. When the save fails, the form SHALL keep the typed values and show a message, or a link to sign-in when the session has ended. The message of the last request SHALL go away as soon as the user submits the form again, before the new request ends, also when that submit breaks a rule of a field and sends no request. When the new request fails as well, its message SHALL be shown, also when it is the same one.

#### Scenario: The values of a new transaction

- GIVEN a user whose default currency is USD
- WHEN the user opens the form of a new transaction
- THEN it is an expense in USD, dated today, without an amount and a category

#### Scenario: Values that are missing

- GIVEN the form of a new transaction
- WHEN the user saves it without an amount and a category
- THEN the form asks for a positive amount and for a category
- AND no transaction is created

#### Scenario: The type changes the categories

- GIVEN a new expense with a chosen category
- WHEN the user changes the type to income
- THEN the picker offers only categories of income and the chosen category is cleared

#### Scenario: A copy of a transaction

- GIVEN a transaction dated 3 February 2025
- WHEN the user duplicates it and saves the form
- THEN a new transaction with the same type, amount, currency, category and note and the date of today is created
- AND the source is unchanged

#### Scenario: An edit of a transaction

- GIVEN the edit form of a transaction, filled with its values
- WHEN the user changes the amount and saves
- THEN this transaction has the new amount

#### Scenario: The save fails

- GIVEN the edit form with a changed note
- WHEN the save answers that the transaction no longer exists, or that the session has ended
- THEN the form shows a message, or a link to sign-in, and keeps the changed note

#### Scenario: The category does not fit the type

- GIVEN a category whose type was changed elsewhere
- WHEN the user saves a transaction with it
- THEN nothing is saved and the form receives the reason

#### Scenario: The user saves again after an error

- GIVEN the transaction form with the message of a failed save
- WHEN the user saves again and the new request still runs
- THEN the form shows no message

#### Scenario: The next save breaks a rule of a field

- GIVEN the transaction form with the message of a failed save
- WHEN the user clears the amount and saves
- THEN the old message is gone and the form asks for a positive amount
- AND no request is sent

#### Scenario: The next save fails as well

- GIVEN the transaction form with a changed note and the message of a failed save
- WHEN the user saves again and the new request fails, with the same or another reason
- THEN the form shows only the message of the new failure
- AND it keeps the changed note
