# Import and export

## Purpose

Importing transactions from a CSV or JSON file and exporting them to one. This file holds the requirements added by stories so far; the baseline requirements of the area are added by the ARCH-08 slice migrations.

## Requirements

### Requirement: Text fields of the CSV export cannot start a spreadsheet formula

In the CSV export, the system SHALL prefix the value of every column except `Amount` with a single quote (`'`) when its first non-whitespace character is `=`, `+`, `-` or `@`, or when its first character is a tab or a carriage return. The system SHALL keep the original value, including its leading whitespace, after the prefix, and SHALL add no prefix to any other value. CSV quoting applies to the prefixed value.

#### Scenario: A formula after leading whitespace is guarded

- GIVEN a transaction whose note is ` =1+1`, with one leading space
- WHEN the user exports the transactions as CSV
- THEN the `Note` field of the record is `' =1+1`

#### Scenario: Every trigger is recognised after any leading whitespace

- GIVEN values that start with whitespace (spaces, a no-break space or a line break) followed by `=`, `+`, `-` or `@`
- WHEN they are written as text fields of the CSV export
- THEN each is prefixed with `'` and its whitespace is unchanged

#### Scenario: A guarded field is still quoted

- GIVEN a transaction whose note is `  @SUM(A1,A2)`, with two leading spaces
- WHEN the user exports the transactions as CSV
- THEN the `Note` field of the record is `"'  @SUM(A1,A2)"`

#### Scenario: A field that starts with a trigger is guarded

- GIVEN values whose first character is `=`, `+`, `-`, `@`, a tab or a carriage return
- WHEN they are written as text fields of the CSV export
- THEN each is prefixed with `'`

#### Scenario: A field without a leading trigger is unchanged

- GIVEN the values `  Lunch`, `a = b`, a single space and an empty string
- WHEN they are written as text fields of the CSV export
- THEN each is written exactly as it is, without a prefix

### Requirement: The Amount column of the CSV export is never guarded

The system SHALL write the `Amount` value of a CSV record exactly as the export row holds it, without the formula prefix, and SHALL quote it only when it contains a comma, a double quote or a line break.

#### Scenario: An amount that starts with a trigger character is not prefixed

- GIVEN an export row whose `Amount` is `-5.00`
- WHEN the row is written as CSV
- THEN the `Amount` field of the record is `-5.00`

#### Scenario: An amount that needs quoting is quoted and not prefixed

- GIVEN an export row whose `Amount` is `-1,234.56`
- WHEN the row is written as CSV
- THEN the `Amount` field of the record is `"-1,234.56"`

### Requirement: The downloaded CSV file keeps the byte order mark of the export

The system SHALL save the CSV export with the UTF-8 byte order mark that the API sends at its start, so that a spreadsheet program recognises the encoding.

#### Scenario: The CSV file starts with the byte order mark

- GIVEN a signed-in user with transactions in the month
- WHEN the user exports the month as CSV
- THEN the downloaded file starts with the character `U+FEFF`, followed by the header row

### Requirement: An expired session during an import or an export is shown with a link to sign-in

When the session of the user ended before an import or an export is started, the system SHALL show a message that the session has expired with a link to sign-in, and SHALL import nothing.

#### Scenario: An import after the session ended

- GIVEN a user who sees the preview of a file and whose session ended after that
- WHEN the user starts the import
- THEN the page shows "Your session has expired. Sign in again to continue."
- AND the link "Sign in" leads to the sign-in page
- AND after signing in the list has no transaction of the file

#### Scenario: An export after the session ended

- GIVEN a user whose session has ended
- WHEN the user exports the month
- THEN the export menu shows the message with the link and no file is downloaded
