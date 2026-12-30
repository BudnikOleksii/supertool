# Delta: import and export

## ADDED Requirements

### Requirement: The focus is on the export button after an export

When an export ends, with a file or with a message of an error, the system SHALL put the keyboard focus back on the export button. A focus that the user moved to another element while the export ran SHALL stay there.

#### Scenario: The focus after a finished export

- GIVEN an export that the user started from the menu
- WHEN the file is downloaded
- THEN the focus is on the export button

#### Scenario: The focus after a failed export

- GIVEN an export that the user started from the menu
- WHEN it fails and its message is shown
- THEN the focus is on the export button

#### Scenario: The user moved the focus during the export

- GIVEN an export that still runs
- WHEN the user moves the focus to another element and the export ends
- THEN the focus stays on that element
