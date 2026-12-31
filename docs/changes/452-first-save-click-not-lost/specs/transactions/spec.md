## ADDED Requirements

### Requirement: The first click on the save button of the transaction form counts

One mouse click on the save button of the form of a new, a copied or an edited transaction SHALL submit the form exactly once, also when the amount or the date still has the focus and its value is wrong or was just corrected. While the mouse button is down on the save button, no message of a field SHALL appear or go away, and the focus SHALL stay in the field. When the user leaves the amount or the date with a wrong value in another way, its message SHALL appear without a save.

#### Scenario: One click with a wrong value in the field that has the focus

- GIVEN the form of a new or an edited transaction with a wrong amount or a wrong date, and the focus still in this field
- WHEN the user clicks the save button once
- THEN the form is submitted once, and no request is sent
- AND every wrong field has its message, and the focus is on the first wrong field

#### Scenario: One click with right values

- GIVEN the form of a new or an edited transaction with right values, and the focus still in the amount
- WHEN the user clicks the save button once
- THEN the transaction is saved once

#### Scenario: One click after a correction

- GIVEN the form of a new or an edited transaction with a message under the amount, because the user left it with a wrong value
- WHEN the user corrects the amount and clicks the save button once, with the focus still in the field
- THEN the transaction is saved once

#### Scenario: The mouse button is released outside the save button

- GIVEN the form of a new transaction with a wrong amount, and the focus still in this field
- WHEN the user presses the mouse on the save button and releases it outside the button
- THEN the form is not submitted, and no message appears

#### Scenario: The user leaves a wrong field without a save

- GIVEN the form of a new transaction that was not saved yet, with a wrong amount or a wrong date
- WHEN the user leaves this field for another one
- THEN its message appears
