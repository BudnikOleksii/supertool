# Import and export

## Purpose

Importing transactions from a CSV or JSON file and exporting them to one. The baseline of the export and of the import page is complete. The rules that the import engine applies to a row are not described here yet: the engine is frozen until ARCH-10.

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

### Requirement: A file of transactions can be chosen or dropped for the import

The import SHALL take one file, from the file dialog or dropped on the import area. The file SHALL have the extension `.json` or `.csv` in any letter case, SHALL not be empty and SHALL not be larger than 5,242,880 bytes, which the screen shows as 5.2 MB. The system SHALL check these rules before it sends the file, and again on the server. It SHALL show the name and the size of an accepted file, and the user SHALL be able to replace or remove it. Removing or replacing the file SHALL also remove its preview and its errors.

#### Scenario: A file is chosen

- GIVEN the import page
- WHEN the user chooses `transactions.json` in the file dialog or drops it on the import area
- THEN its name and its size are shown
- AND the preview can be started

#### Scenario: Several files are dropped

- GIVEN the import page
- WHEN the user drops two files on the import area
- THEN the first one is taken

#### Scenario: The file has the wrong type

- GIVEN a file `notes.txt`, or a file whose whole name is `.json`
- WHEN the user chooses or drops it
- THEN a message says that only .json and .csv files are accepted
- AND no preview is offered

#### Scenario: The file is empty or too large

- GIVEN an empty file, or a file of 5,242,881 bytes
- WHEN the user chooses it
- THEN a message names the reason, and no request is sent

#### Scenario: The largest accepted file

- GIVEN a valid file of exactly 5,242,880 bytes
- WHEN the user previews and imports it
- THEN its transactions are imported

#### Scenario: The file is removed

- GIVEN a file with its preview
- WHEN the user removes the file
- THEN the preview is gone and another file can be chosen

#### Scenario: The keyboard reaches the file field

- GIVEN the import page
- WHEN the user moves through the page with the keyboard
- THEN the file field takes the focus

### Requirement: A file size and its unit stay on one line

Wherever the import shows a file size, the system SHALL join the number and its unit with a no-break space (`U+00A0`), in English and in Ukrainian, so that a line never breaks between them.

#### Scenario: The largest accepted size in the hint

- GIVEN the import area without a file, in English or in Ukrainian
- WHEN the hint names the largest accepted size
- THEN the size is `5.2 MB` in English and `5,2 МБ` in Ukrainian
- AND the character between the number and the unit is `U+00A0`

#### Scenario: The size of the chosen file

- GIVEN the import area in English or in Ukrainian
- WHEN the user chooses a file of 1,500,000 bytes
- THEN the size next to the file name is `1.5 MB` in English and `1,5 МБ` in Ukrainian
- AND the character between the number and the unit is `U+00A0`

### Requirement: A dragged file does not replace the page

While the import area accepts a file, it SHALL be highlighted as long as a dragged file is over it, also over its text and its button. A file dropped next to the area, or on an area that is locked because a request runs, SHALL be ignored, and the browser SHALL not open it.

#### Scenario: The pointer moves inside the import area

- GIVEN a file that is dragged over the import area
- WHEN the pointer moves from the area to its button
- THEN the area stays highlighted

#### Scenario: The file misses the import area

- GIVEN the import page
- WHEN the user drops a file next to the import area
- THEN the page stays as it is and no file is chosen

#### Scenario: The import area is locked

- GIVEN a preview or an import that runs
- WHEN the user drags a file over the area and drops it
- THEN the area is not highlighted and the file is ignored

### Requirement: The import starts with a preview

Before an import the system SHALL show what the file would change: the number of rows, of new rows and of duplicates, the categories and subcategories it would create, and the names of categories that look alike. The preview SHALL change no data. The import SHALL be offered only for a file with new rows.

#### Scenario: The preview of a new file

- GIVEN a file with six transactions that are not in the account
- WHEN the user starts the preview
- THEN it shows six new rows, no duplicates and the categories to create
- AND the import of six transactions is offered

#### Scenario: The same file again

- GIVEN a file that was imported before and has not changed
- WHEN the user starts the preview
- THEN every row is a duplicate
- AND the import cannot be started

#### Scenario: The file has invalid rows

- GIVEN a file with rows that the API rejects
- WHEN the user starts the preview
- THEN a message says that the file could not be imported, and the errors of the rows are listed under it
- AND the preview can be started again

#### Scenario: The preview fails

- GIVEN a preview that gets no answer
- WHEN the user starts it
- THEN a general message is shown and the preview can be started again

### Requirement: The import says what it did

After an import the system SHALL replace the form with a report: the transactions imported, the duplicates skipped, the categories and subcategories created, and the names of categories that look alike. The report SHALL link to the transactions and to the dashboard, and both SHALL show the new data. A failed import SHALL keep the preview, so that the user can try again.

#### Scenario: The import succeeds

- GIVEN the preview of a file with new rows
- WHEN the user starts the import
- THEN the report shows the number of transactions, duplicates and categories
- AND the list of transactions shows the imported ones

#### Scenario: The file has names that look alike

- GIVEN a file with the subcategories "Coffee" and "coffee"
- WHEN it is imported
- THEN the report names both and says that they are separate categories

#### Scenario: The import fails

- GIVEN the preview of a file
- WHEN the import gets no answer
- THEN a general message is shown under the preview and the import can be started again

#### Scenario: The session ends before the import

- GIVEN the preview of a file and a session that has ended
- WHEN the user starts the import
- THEN a message with a link to sign-in is shown and nothing is imported

#### Scenario: Two clicks at once

- GIVEN a chosen file
- WHEN the user clicks the button of the preview or of the import twice at once
- THEN one request is sent
