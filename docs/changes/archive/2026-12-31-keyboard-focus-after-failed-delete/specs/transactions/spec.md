# Delta: transactions

## ADDED Requirements

### Requirement: The focus is on the confirm button after a failed delete of one transaction

When the delete of one transaction fails or gets no answer, and the confirm button lost the keyboard focus because of the request, the system SHALL put the focus back on the confirm button of the open dialog. A focus that the user moved to another element while the delete ran SHALL stay there.

#### Scenario: The focus after a failed delete of one transaction

- GIVEN the open confirmation of a transaction
- WHEN the user confirms with the button and the delete fails or gets no answer
- THEN the dialog stays open with a message
- AND the focus is on the confirm button

#### Scenario: The user moved the focus during the delete of one transaction

- GIVEN a confirmed delete of one transaction that still runs
- WHEN the user moves the focus to another element and the delete fails
- THEN the focus stays on that element
