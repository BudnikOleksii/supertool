# Delta: settings

## ADDED Requirements

### Requirement: The focus is on the confirm button after a failed delete of the account

When the delete of the account fails or gets no answer, and the confirm button lost the keyboard focus because of the request, the system SHALL put the focus back on the confirm button of the open dialog. A focus on another element, for example on the email field from which the user confirmed with the Enter key, SHALL stay there.

#### Scenario: The focus after a failed delete of the account

- GIVEN the open delete dialog with the email of the account
- WHEN the user confirms with the button and the delete fails or gets no answer
- THEN the dialog stays open with a message
- AND the focus is on the confirm button

#### Scenario: The user confirms from the email field

- GIVEN the open delete dialog with the email of the account and the focus in the email field
- WHEN the user presses Enter and the delete fails
- THEN the focus stays in the email field
