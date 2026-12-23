# Import and export

## Purpose

Importing transactions from a CSV or JSON file and exporting them to one. This file holds the requirements added by stories so far; the baseline of the export is complete, the baseline of the import is added by ARCH-08.

## Requirements

### Requirement: The list of a month can be exported as a CSV or a JSON file

On the list of transactions and on the list of one category, the system SHALL offer an export as CSV and as JSON. The export SHALL cover the month that the list shows. On the list of transactions it SHALL also apply the chosen type, category and sort order; on the list of one category it SHALL hold that category only. The browser SHALL save the file under the name the API gives it, or as `transactions.csv` or `transactions.json` when the API gives none.

#### Scenario: The formats of the export

- GIVEN a list of transactions
- WHEN the user opens the export menu
- THEN it offers CSV and JSON, in this order

#### Scenario: The month is exported in the chosen format

- GIVEN a month with transactions
- WHEN the user chooses CSV or JSON
- THEN a file of that format with the transactions of the month is downloaded

#### Scenario: The export follows the filter of the list

- GIVEN a list that is filtered by the type "Income"
- WHEN the user exports it as JSON
- THEN the file holds income only

#### Scenario: The API gives no file name

- GIVEN an answer of the API without a file name
- WHEN the user exports the list as CSV or JSON
- THEN the file is called `transactions.csv` or `transactions.json`

#### Scenario: The export fails

- GIVEN an export that the API rejects or does not answer
- WHEN the user chooses a format
- THEN a message under the export button says that the export could not be created
- AND no file is downloaded

### Requirement: An export that does not hold every transaction says so

The API exports at most 10,000 transactions. When it cuts an export at this limit, the system SHALL still download the file and SHALL show a message under the export button that names the limit and asks the user to narrow the filters. The message SHALL disappear when the next export starts.

#### Scenario: The export is cut

- GIVEN a list with more than 10,000 transactions
- WHEN the user exports it
- THEN the file is downloaded
- AND the message "Only the first 10,000 transactions were exported. Narrow the filters to get the rest." is shown

#### Scenario: The export is complete

- GIVEN a list with at most 10,000 transactions
- WHEN the user exports it
- THEN the file is downloaded and no message is shown

#### Scenario: A complete export follows a cut one

- GIVEN the message of a cut export
- WHEN the user narrows the filters and exports again
- THEN the message is gone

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
