## ADDED Requirements

### Requirement: A save of the transaction form without an answer can be tried again

When the save of a new or of an edited transaction gets no answer, for example because the connection is lost, the page SHALL stay, and the form SHALL keep the typed values, show the general error message and enable its button again.

#### Scenario: The connection is lost while a new transaction is saved

- GIVEN the form of a new transaction with an amount, a category and a note, and a lost connection
- WHEN the user saves
- THEN the form shows "Something went wrong. Please try again." and keeps the typed values
- AND its button is enabled

#### Scenario: The connection is lost while an edited transaction is saved

- GIVEN the edit form of a transaction with a changed note, and a lost connection
- WHEN the user saves
- THEN the form shows the same message and keeps the changed note
- AND its button is enabled

#### Scenario: The connection is back

- GIVEN the form of a new or an edited transaction with the message of a save without an answer
- WHEN the connection is back and the user saves again
- THEN the transaction is saved with the typed values and the list is shown
