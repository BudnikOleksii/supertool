## ADDED Requirements

### Requirement: A failed save leads to the first wrong field of the transaction form

When the user saves the form of a new, a copied or an edited transaction with one or more wrong values, the system SHALL send nothing and SHALL move the focus to the first wrong field in the order of the screen: amount, currency, category, date. The list of the currency or of the category SHALL stay closed when its field gets the focus. An error that the server returns after the save SHALL move the focus to no field.

#### Scenario: Several values are wrong

- GIVEN the transaction form without a category and with a date outside the bounds
- WHEN the user saves it
- THEN the focus is on the category
- AND no request is sent

#### Scenario: Every value is wrong

- GIVEN the transaction form with a wrong amount, no currency, no category and a wrong date
- WHEN the user saves it
- THEN the focus is on the amount

#### Scenario: Only the category is missing

- GIVEN the transaction form with every value except the category
- WHEN the user saves it, with the mouse or with the keyboard alone
- THEN the focus is on the category field and its list is closed

#### Scenario: Only the currency is missing

- GIVEN the transaction form with every value except the currency
- WHEN the user saves it
- THEN the focus is on the currency field and its list is closed

#### Scenario: The server refuses the save

- GIVEN the transaction form with valid values
- WHEN the save answers with an error
- THEN the form shows a general message
- AND no field is reported as invalid and the focus moves to no field

### Requirement: A wrong field of the transaction form says why it is wrong

While a message is shown under the amount, the currency, the category or the date of the transaction form, the system SHALL report this field to assistive technology as invalid, with the message as its description. When the message goes away, the field SHALL NOT be reported as invalid and SHALL have no description from it. A message SHALL be announced as soon as it appears. Leaving the currency or the category without a choice SHALL NOT show a message.

#### Scenario: A message is shown

- GIVEN the transaction form with a wrong amount, no currency, no category and a wrong date
- WHEN the user saves it
- THEN each of the four fields is reported as invalid and is described by its own message

#### Scenario: The value is corrected

- GIVEN the transaction form with a message under a field after a failed save
- WHEN the user corrects the value of this field
- THEN the message is gone, and the field is not invalid and has no description

#### Scenario: The user leaves a field without a choice

- GIVEN the form of a new transaction that was not saved yet
- WHEN the user leaves the currency or the category without a choice
- THEN no message appears under it

### Requirement: The currency and the category of the transaction form say their name and their value

The accessible name of the currency field and of the category field of the transaction form SHALL hold the name of the field and the text that the field shows: the chosen value, or the placeholder without a choice. The list of the main categories SHALL keep the name of the field without the value.

#### Scenario: A value is chosen

- GIVEN the transaction form with the currency EUR and the category "Taxi"
- WHEN a screen reader reads the two fields
- THEN their names are "Currency, EUR" and "Category, " with the text shown for "Taxi"

#### Scenario: Nothing is chosen

- GIVEN the transaction form without a currency and a category
- WHEN a screen reader reads the two fields
- THEN their names are "Currency, Select a currency" and "Category, Select a category"

#### Scenario: The form in Ukrainian

- GIVEN the transaction form in Ukrainian with the currency EUR
- WHEN a screen reader reads the currency field
- THEN its name is "Валюта, EUR"
