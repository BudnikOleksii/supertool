# Import and export: delta of #388

## ADDED Requirements

### Requirement: The message of a failed preview or import goes away with the next request

The message of a failed preview or import SHALL go away as soon as the user starts a preview or an import again, before the new request ends. While an import is started again, its preview SHALL stay visible. When the new request fails as well, the system SHALL show the message of the new failure and not the old one.

#### Scenario: The preview is started again

- GIVEN a chosen file with the message of a failed preview
- WHEN the user starts the preview again and the request still runs
- THEN no message is shown

#### Scenario: The import is started again

- GIVEN the preview of a file with the message of a failed import
- WHEN the user starts the import again and the request still runs
- THEN no message is shown
- AND the preview is still visible

#### Scenario: A new preview after a failed import

- GIVEN the preview of a file with the message of a failed import
- WHEN the user chooses another file, starts its preview and the request still runs
- THEN no message is shown

#### Scenario: The next import finds its preview out of date

- GIVEN the preview of a file with the message of a failed import
- WHEN the user starts the import again, it is refused because its preview is out of date, and the new preview still runs
- THEN the message of the failed import is not shown, and it does not come back when the new preview ends

#### Scenario: The new request fails too

- GIVEN the message of a failed preview or import
- WHEN the user starts the same request again and it fails for another reason
- THEN only the message of the new failure is shown
