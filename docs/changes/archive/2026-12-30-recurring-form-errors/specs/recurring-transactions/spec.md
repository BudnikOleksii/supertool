## ADDED Requirements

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
