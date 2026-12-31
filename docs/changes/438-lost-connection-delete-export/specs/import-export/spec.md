## ADDED Requirements

### Requirement: An export without an answer can be tried again

When an export gets no answer, for example because the connection is lost, it SHALL count as failed: the page and its list SHALL stay, no file SHALL be downloaded, and the system SHALL show a message under the export button that the export failed. The message SHALL go away when the next export starts.

#### Scenario: The connection is lost during an export

- GIVEN a list of transactions and a lost connection
- WHEN the user exports it
- THEN the list stays and no file is downloaded
- AND the message "The export couldn’t be created. Please try again." is shown

#### Scenario: The connection is back after a failed export

- GIVEN a list with the message of an export without an answer
- WHEN the connection is back and the user exports again
- THEN the file is downloaded and the message is gone
