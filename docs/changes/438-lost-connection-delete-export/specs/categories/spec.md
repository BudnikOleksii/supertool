## ADDED Requirements

### Requirement: A delete of a category without an answer can be tried again

When the delete of a category gets no answer, for example because the connection is lost, it SHALL count as failed: the page SHALL stay, and the dialog SHALL stay open with the general error message, SHALL keep the chosen targets and SHALL enable its button again.

#### Scenario: The connection is lost during the delete of a category without linked items

- GIVEN the delete dialog of a category without linked items, and a lost connection
- WHEN the user confirms
- THEN the dialog stays open and says "Something went wrong. Please try again."
- AND it asks for no target

#### Scenario: The connection is lost after the targets were chosen

- GIVEN the delete dialog of a category with chosen targets, and a lost connection
- WHEN the user confirms
- THEN the dialog stays open, says "Something went wrong. Please try again." and keeps the chosen targets

#### Scenario: The connection is back after a failed delete of a category

- GIVEN the delete dialog with chosen targets and the message of a delete without an answer
- WHEN the connection is back and the user confirms again
- THEN the category is gone from the list and its linked items are in the chosen targets
