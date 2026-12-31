## ADDED Requirements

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
