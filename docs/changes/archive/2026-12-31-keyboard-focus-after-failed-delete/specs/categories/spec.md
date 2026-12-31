# Delta: categories

## ADDED Requirements

### Requirement: The focus stays in the dialog after a failed delete of a category

When the delete of a category fails or gets no answer, and the confirm button lost the keyboard focus because of the request, the system SHALL put the focus back on the confirm button of the open dialog, also when the dialog now asks for a target. A focus that the user moved to another element while the delete ran SHALL stay there.

#### Scenario: The focus after a failed delete of a category

- GIVEN the open delete dialog of a category
- WHEN the user confirms with the button and the delete fails or gets no answer
- THEN the dialog stays open with a message
- AND the focus is on the confirm button

#### Scenario: The focus when the dialog starts to ask for a target

- GIVEN the open delete dialog of a category that shows no target field
- WHEN the user confirms with the button and the server answers that the category has linked items
- THEN the dialog asks for a target
- AND the focus is on the confirm button of the dialog

#### Scenario: The user moved the focus during the delete of a category

- GIVEN a confirmed delete with a chosen target that still runs
- WHEN the user moves the focus to a target field and the delete fails
- THEN the focus stays on that field

### Requirement: The category field of a form shows its focus also to a user of the mouse

When a failed save of the transaction form or of the recurring transaction form moves the focus to the category field, the field SHALL show a focus ring, whether the user saved with the mouse or with the keyboard.

#### Scenario: The transaction form is saved with the mouse without a category

- GIVEN the transaction form with every value except the category
- WHEN the user clicks the save button with the mouse
- THEN the focus is on the category field and the field shows a focus ring

#### Scenario: The recurring transaction form is saved with the mouse without a category

- GIVEN the recurring transaction form with every value except the category
- WHEN the user clicks the save button with the mouse
- THEN the focus is on the category field and the field shows a focus ring
