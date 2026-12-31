## ADDED Requirements

### Requirement: A delete of one transaction without an answer can be tried again

When the delete of one transaction gets no answer, for example because the connection is lost, it SHALL count as failed: the page and its list SHALL stay, and the confirmation SHALL stay open with the general error message and SHALL enable its button again.

#### Scenario: The connection is lost during the delete of one transaction

- GIVEN the open confirmation of a transaction and a lost connection
- WHEN the user confirms
- THEN the dialog stays open and says "Something went wrong. Please try again."
- AND the list behind it still shows the same rows

#### Scenario: The connection is back after a failed delete of one transaction

- GIVEN the confirmation of a transaction with the message of a delete without an answer
- WHEN the connection is back and the user confirms again
- THEN the transaction is deleted and the list no longer shows it
