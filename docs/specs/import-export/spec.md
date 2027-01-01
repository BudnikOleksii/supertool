# Import and export

## Purpose

Importing transactions from a CSV or JSON file and exporting them to one. The baseline of the export, of the import page and of the rules that the import engine applies to a row is complete.

## Requirements

### Requirement: The list of a month can be exported as a CSV or a JSON file

On the list of transactions and on the list of one category, the system SHALL offer an export as CSV and as JSON. The export SHALL cover the month that the list shows, or every month while "All months" is on. On the list of transactions it SHALL also apply the chosen type, category, text search and sort order, and hold the same transactions that the list finds with them on all its pages, up to the limit of an export; on the list of one category it SHALL hold that category only. The browser SHALL save the file under the name the API gives it, or as `transactions.csv` or `transactions.json` when the API gives none.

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

#### Scenario: The export follows the text search of the list

- GIVEN a list with a text search, a type and a category
- WHEN the user exports it as CSV or as JSON
- THEN the file holds only the transactions that the list finds with this search and these filters

#### Scenario: The export of a list without a text search

- GIVEN a list without a text search, or an export request whose search is empty or only spaces
- WHEN the list is exported
- THEN the file holds every transaction that matches the other filters

#### Scenario: The API gives no file name

- GIVEN an answer of the API without a file name
- WHEN the user exports the list as CSV or JSON
- THEN the file is called `transactions.csv` or `transactions.json`

#### Scenario: The export fails

- GIVEN an export that the API rejects or does not answer
- WHEN the user chooses a format
- THEN a message under the export button says that the export could not be created
- AND no file is downloaded

#### Scenario: The export of all months

- GIVEN a list with "All months" on, a search, filters and a sort order
- WHEN the user exports it as CSV or as JSON
- THEN the request has no start date and no end date
- AND the file holds the transactions of every month that the list finds, in the order of the list, up to the limit of an export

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

### Requirement: The export refuses a search that the list refuses

The API SHALL check the parameter `search` of the export by the rules of the list of transactions: one text of at most 200 characters without the character U+0000. It SHALL refuse any other value with status 400, the code `VALIDATION_ERROR` and the same validation messages as the list, for CSV and for JSON.

#### Scenario: A search that is not valid

- GIVEN a signed-in user
- WHEN the client exports transactions with a `search` of 201 characters, with U+0000 in it, or given twice
- THEN the response is 400 with the error code `VALIDATION_ERROR`
- AND its validation messages are those of the list for the same `search`

#### Scenario: The longest search

- GIVEN a signed-in user
- WHEN the client exports transactions with a `search` of 200 characters
- THEN the response is 200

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

### Requirement: Text fields of the CSV export cannot start a spreadsheet formula

In the CSV export, the system SHALL prefix the value of every column except `Amount` with a single quote (`'`) when its first non-whitespace character is `=`, `+`, `-` or `@`, or when its first character is a tab or a carriage return. Apostrophes at the start of the value SHALL NOT count for this rule, so a value that already starts with `'` before such a text gets one more. The system SHALL keep the original value, including its leading whitespace, after the prefix, and SHALL add no prefix to any other value. CSV quoting applies to the prefixed value.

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

#### Scenario: A name that starts with an apostrophe and a sign gets one more

- GIVEN the values `'=Food` and `''=Food`
- WHEN they are written as text fields of the CSV export
- THEN they are written as `''=Food` and `'''=Food`

#### Scenario: An apostrophe before a plain text is unchanged

- GIVEN the values `'90s` and `'Food`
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

### Requirement: A file without transactions is refused with its reason

When a CSV or JSON file is not empty but holds no row, the system SHALL refuse its preview and its import and change no data. The API SHALL answer with the status 400, the code `VALIDATION_ERROR` and the reason `NO_TRANSACTIONS` in the details. The screen SHALL say in the language of the user that the file has no transactions, and SHALL NOT point to a list of issues.

#### Scenario: A CSV file with only a header line

- GIVEN a CSV file whose only line is `Date,Category,Subcategory,Type,Amount,Currency,Note`
- WHEN the user starts the preview
- THEN the screen says "The file has no transactions. Choose a file with at least one transaction."
- AND it shows no list of errors and no text that points to one

#### Scenario: A JSON file with an empty list

- GIVEN a JSON file with the content `[]`
- WHEN the user starts the preview
- THEN the screen says "The file has no transactions. Choose a file with at least one transaction."
- AND it shows no list of errors and no text that points to one

#### Scenario: The message in Ukrainian

- GIVEN the import page in Ukrainian, and a CSV file with only a header line or a JSON file with an empty list
- WHEN the user starts the preview
- THEN the screen says "У файлі немає транзакцій. Оберіть файл, у якому є принаймні одна транзакція."

#### Scenario: The answer of the API

- GIVEN a CSV file with only a header line, or a JSON file with an empty list
- WHEN the preview or the import of the file is requested
- THEN the API answers with the code `VALIDATION_ERROR` and the reason `NO_TRANSACTIONS`, and nothing is written

#### Scenario: A file that is refused for another reason

- GIVEN a file with a wrong row
- WHEN the user starts the preview
- THEN the API gives no reason `NO_TRANSACTIONS`, and the screen lists the errors of the rows as before

### Requirement: A file that is refused as a whole is refused with its reason

When the content of a file cannot be read as a list of transactions, or the file has more than 3,000 rows, the system SHALL refuse its preview and its import and change no data. The API SHALL answer with the status 400, the code `VALIDATION_ERROR` and one of these reasons in the details:

- `INVALID_JSON`: a JSON file is not valid JSON;
- `NOT_A_LIST`: the content of a JSON file is valid, but is not a list;
- `INVALID_CSV`: a CSV file is not valid CSV;
- `MISSING_COLUMNS`: a CSV file with at least one row lacks a required column (Date, Category, Type, Amount, Currency); the details also hold the names of the missing columns;
- `TOO_MANY_ROWS`: the file has more than 3,000 rows.

A CSV file that lacks a required column and also has too many rows SHALL get the reason `MISSING_COLUMNS`.

The screen SHALL name the reason in the language of the user, and SHALL NOT point to a list of issues. The message about missing columns SHALL name them as the file has to hold them, in every language, and the message about too many rows SHALL name the limit.

#### Scenario: A file that is not valid JSON

- GIVEN a JSON file with the content `{nope`
- WHEN the user starts the preview
- THEN the screen says "The file is not valid JSON. Check its content or export it again."

#### Scenario: A JSON file that is not a list

- GIVEN a JSON file whose content is one object
- WHEN the user starts the preview
- THEN the screen says "The JSON file does not hold a list of transactions. Choose a file whose content is a list."

#### Scenario: A file that is not valid CSV

- GIVEN a CSV file with a quote that is never closed, or with a row that has fewer fields than the header
- WHEN the user starts the preview
- THEN the screen says "The file is not valid CSV. Check that every row has the same number of columns and that every quote is closed."

#### Scenario: A CSV file without required columns

- GIVEN a CSV file with a row and without the columns Type and Amount
- WHEN the user starts the preview
- THEN the screen says "The first line of the file must name every required column. Missing: Type, Amount."

#### Scenario: A file with too many rows

- GIVEN a file with 3,001 rows
- WHEN the user starts the preview
- THEN the screen says "The file has too many rows. The limit is 3,000. Choose a file with fewer rows."

#### Scenario: A file with as many rows as the limit

- GIVEN a file with 3,000 valid rows
- WHEN the user starts the preview
- THEN the preview is shown

#### Scenario: The reasons in Ukrainian

- GIVEN the import page in Ukrainian and a file that is refused for one of the five reasons
- WHEN the user starts the preview
- THEN the screen names the reason in Ukrainian, with the names of the missing columns as the file has to hold them

#### Scenario: The answer of the API to a refused file

- GIVEN a file that is refused for one of the five reasons
- WHEN the preview or the import of the file is requested
- THEN the API answers with the status 400, the code `VALIDATION_ERROR` and the reason, and nothing is written
- AND for missing columns the details hold their names

### Requirement: A refusal without a known reason shows a general message

When the API refuses a file with a reason that the screen does not know, with the reason `MISSING_COLUMNS` but without the names of the columns, or without a reason and without errors of rows, the screen SHALL show a general message in the language of the user that does not point to a list. The screen SHALL point to a list of issues only when it shows one.

#### Scenario: A reason that the screen does not know

- GIVEN a file that the API refuses with a reason that the screen does not know
- WHEN the user starts the preview or the import
- THEN the screen says "The file could not be imported. Check the file and try again." and shows no list

#### Scenario: Errors of rows

- GIVEN a file with a wrong row
- WHEN the user starts the preview
- THEN the screen says "The file could not be imported. Review the issues below, fix the file, and try again." above the list of the errors

### Requirement: The screen says when it does not list every error of a file

Under the errors of the rows, the system SHALL list the errors that the API returns, at most 50. When the file has more errors than the list, the system SHALL say how many errors the list shows and how many the file has. When the list holds every error, it SHALL show no total. The keyboard SHALL reach the list, so that it can be scrolled.

#### Scenario: The file has more errors than the list

- GIVEN a file with 60 errors
- WHEN the user starts the preview
- THEN 50 errors are listed
- AND the screen says "Showing the first 50 of 60 errors."

#### Scenario: The list holds every error

- GIVEN a file with 2 errors
- WHEN the user starts the preview
- THEN both are listed and no total is shown

#### Scenario: The errors appear with the import

- GIVEN the preview of a file
- WHEN the import is refused with more errors than the list holds
- THEN the screen says how many errors there are, as it does for the preview

#### Scenario: The keyboard reaches the list of errors

- GIVEN a list of errors that is longer than its box
- WHEN the user moves through the page with the keyboard
- THEN the list takes the focus

### Requirement: The errors of rows are in the language of the user

The screen SHALL show each error of a row in the language of the user, English or Ukrainian, for the preview and for the import. Each error SHALL name the number of the row, the column and what is expected; the error of a row that is not an object SHALL name the row and the fields that it needs. The names of the columns, the types `Expense` and `Income` and the date formats `MM/DD/YYYY` and `YYYY-MM-DD` SHALL stay as the file has to hold them, in both languages.

When the API reports an error of a kind that the screen does not know, the screen SHALL show the English text of the API for it, at its place in the list, and the other errors in the language of the user.

#### Scenario: The errors in English

- GIVEN the English import screen and a file whose first row has a wrong value in each of the six fields and whose second row is a text
- WHEN the user starts the preview
- THEN seven errors are listed in English, each with the number of its row
- AND the error of the type is `Row 1: "Type" must be "Expense" or "Income"`

#### Scenario: The errors in Ukrainian

- GIVEN the same file and the Ukrainian import screen
- WHEN the user starts the preview
- THEN the same seven errors are listed in Ukrainian, in the same order
- AND the error of the type is `Рядок 1: у стовпці «Type» має бути «Expense» або «Income»`

#### Scenario: The import is refused for a wrong row

- GIVEN the preview of a file on the screen
- WHEN the import is refused with errors of rows
- THEN they are in the language of the user, as for the preview

#### Scenario: A kind of error that the screen does not know

- GIVEN an answer of the API with one error of a known kind and one of an unknown kind
- WHEN the screen shows the errors
- THEN the error of the known kind is in the language of the user
- AND the error of the unknown kind is the text of the API

### Requirement: The import says what it did

After an import the system SHALL replace the form with a report: the transactions imported, the duplicates skipped, the categories and subcategories created, and the names of categories that look alike. The report SHALL link to the transactions and to the dashboard, and both SHALL show the new data. A failed import SHALL keep the preview, so that the user can try again, unless it failed because the preview is out of date.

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

### Requirement: The screen imports only what its preview says

The system SHALL send the token of the preview that the user sees with the import. When the API answers that this preview is out of date, the system SHALL import nothing, SHALL say so, and SHALL replace the preview with a new one of the same file. It SHALL import only after the user starts the import again. The controls SHALL stay locked until the new preview is shown. The message SHALL go away when the user starts the import or a preview again, or replaces or removes the file.

#### Scenario: The data did not change

- GIVEN the preview of a file
- WHEN the user starts the import
- THEN the import is sent with the token of this preview
- AND the report is shown

#### Scenario: The data changed after the preview

- GIVEN the preview of a file with six new rows
- WHEN two of these rows are imported in another tab, and the user then starts the import
- THEN nothing is imported
- AND the screen says that the data changed after the preview and that nothing was imported
- AND the preview says four new rows and two duplicates

#### Scenario: The user confirms the new preview

- GIVEN the new preview after the message that nothing was imported
- WHEN the user starts the import
- THEN the import is sent with the token of the new preview
- AND the report says that four transactions were imported

#### Scenario: No new row is left

- GIVEN the preview of a file with new rows
- WHEN all of them are imported in another tab, and the user then starts the import
- THEN the message and a preview without new rows are shown
- AND the import cannot be started

#### Scenario: The new preview fails

- GIVEN an import that was refused because its preview is out of date
- WHEN the new preview fails
- THEN the screen says that nothing was imported and shows the error of the preview
- AND the old preview is gone and the preview can be started again

#### Scenario: The data changes again

- GIVEN the new preview after the message that nothing was imported
- WHEN the data changes once more and the user starts the import
- THEN the message goes away while the request runs and is shown again after it
- AND nothing is imported and another new preview is shown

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

### Requirement: The import and the boot seed use one check of a row

The import of a file, its preview and the boot seed SHALL accept and refuse the same rows. A row SHALL be an object with these fields:

- `Date`: a day that exists, as `MM/DD/YYYY` or `YYYY-MM-DD`, with or without a time after a space
- `Category`: a text that is not empty
- `Type`: `Expense` or `Income`, in any letter case
- `Amount`: a number that is greater than 0 after it is rounded to two decimal places, with at most 12 digits before the decimal point
- `Currency`: a known ISO 4217 code
- `Subcategory`: a text, or nothing

The system SHALL NOT read an unknown type as an expense. For every wrong field the error SHALL name the number of the row, counted from 1, and the field. The error for `Date` SHALL say that the day has to exist and SHALL name both accepted formats, `MM/DD/YYYY` and `YYYY-MM-DD`. An import and its preview SHALL report the first 50 errors and, next to them, the total number of errors of the file; the seed SHALL report all of them, each as an English text on its own line. Each error in the answer of the API SHALL hold the number of the row (`rowNumber`), the kind of the error (`reason`) and the same English text (`message`). When a row is wrong, nothing of the file SHALL be stored.

#### Scenario: A wrong field in an import

- GIVEN a file with a wrong value in one of the six fields of a row
- WHEN the user imports it
- THEN the import is refused, and the error names the row and the field
- AND no row of the file is stored

#### Scenario: A date that is not a day

- GIVEN a file with a row whose `Date` is `2027-02-29` or `02/30/2025`
- WHEN the user previews or imports it
- THEN the error of the row says that the day has to exist
- AND it names both `MM/DD/YYYY` and `YYYY-MM-DD`

#### Scenario: The same wrong field in the seed

- GIVEN a seed file with the same wrong row
- WHEN the seed file is loaded
- THEN it is refused, and the error names the file and holds the English text for the row, the same as `message` in the answer of the API

#### Scenario: A row that is not an object

- GIVEN a file or a seed file with a text in the place of a row
- WHEN it is imported or loaded
- THEN it is refused, and the error names the row

#### Scenario: The type is written in lower case

- GIVEN a file or a seed file with a row of the type `income`
- WHEN it is imported or loaded
- THEN the row is an income

#### Scenario: More errors than the list holds

- GIVEN a file with 30 rows that have two wrong fields each
- WHEN the user previews or imports it
- THEN the answer lists the first 50 errors
- AND it says that there are 60 errors

#### Scenario: Fewer errors than the limit

- GIVEN a file with one row that has two wrong fields
- WHEN the user previews or imports it
- THEN the answer lists two errors and says that there are 2

#### Scenario: The answer of the API to a wrong row

- GIVEN a file whose second row has the type `Transfer`
- WHEN it is previewed or imported
- THEN the API answers with the status 400, the code `VALIDATION_ERROR` and one error in the details
- AND this error has the `rowNumber` 2, the `reason` `INVALID_TYPE` and the `message` `Row 2: "Type" must be "Expense" or "Income"`

### Requirement: The CSV import takes the formula guard of the export away

When the import or its preview reads a CSV file, the system SHALL remove exactly one single quote (`'`) from the start of `Category` and of `Subcategory`, and only when the text after it is one that the CSV export prefixes. It SHALL remove it before it checks the row, compares it with the known rows and looks for its categories. Every other text SHALL stay as it is. A CSV file of the export SHALL therefore give the names that the account had when it was exported. A CSV that was written by hand is read by the same rule. In a JSON file the system SHALL remove no single quote.

#### Scenario: An exported file is imported into the same account

- GIVEN an account with imported transactions whose category and subcategory names start with `=`, `+`, `-` or `@`
- WHEN the user exports them as CSV and imports the file again
- THEN the preview says that every row is a duplicate and names no category to create
- AND the import adds no transaction and no category

#### Scenario: An exported file is imported into another account

- GIVEN the CSV export of such an account
- WHEN a user without categories imports it
- THEN the categories of that user have the same names as the ones of the first account

#### Scenario: Names that differ only in the apostrophe

- GIVEN an account with imported transactions in the categories `=Food`, `'=Food` and `''=Food`
- WHEN the user exports them as CSV and imports the file again
- THEN no transaction and no category is added
- AND a user without categories who imports the file gets the same three names

#### Scenario: Every guarded text loses one apostrophe

- GIVEN texts that the export prefixes: with `=`, `+`, `-`, `@`, a tab or a carriage return at the start, or with whitespace before one of the four signs
- WHEN the guard is removed from what the export wrote
- THEN each is the original text again

#### Scenario: An apostrophe that is no guard stays

- GIVEN a CSV file with the categories `'90s` and `'Food`
- WHEN the user imports it
- THEN the names are `'90s` and `'Food`

#### Scenario: A JSON file is read as it is

- GIVEN a JSON file with the categories `=Food` and `'=Food`
- WHEN the user imports it
- THEN the names are `=Food` and `'=Food`

### Requirement: The error about an amount says that the import rounds

The import SHALL round an amount to two decimal places, half up. The error text about an amount SHALL say that the amount has to be greater than 0 after this rounding, and SHALL NOT say that an amount with more decimal places is refused.

#### Scenario: An amount with three decimal places

- GIVEN a file with the amount `10.005`
- WHEN the user imports it
- THEN the transaction is stored with the amount `10.01`

#### Scenario: An amount that is not positive after the rounding

- GIVEN a file with the amount `0`, `-5`, `0.004` or `abc`
- WHEN the user imports it
- THEN the error of the row says in English `"Amount" must be a number greater than 0 after rounding to two decimal places`, and in Ukrainian the same

### Requirement: An import adds only the rows that the account does not know

The import of a file, its preview and the boot seed SHALL recognise a row by its content (date without the time, category, subcategory, type, amount and currency) and by its ordinal among the identical rows of the file. The position of the row in the file SHALL NOT matter. A known row SHALL add no transaction and no category, and SHALL change no existing transaction. A row SHALL stay known when the user edits its transaction or renames, moves or replaces its category. A transaction that the user entered by hand SHALL NOT make a row known.

#### Scenario: A row is added at the start

- GIVEN a file that was imported
- WHEN the user adds a row before the first one and imports the file again
- THEN one transaction is added, the one of the new row
- AND the preview says one new row, and that every other row is a duplicate

#### Scenario: A row is removed

- GIVEN a file that was imported
- WHEN the user removes its first row and imports the file again
- THEN no transaction is added and none is deleted

#### Scenario: The rows have another order

- GIVEN a file that was imported
- WHEN the user imports it again with its rows in another order
- THEN no transaction is added

#### Scenario: Identical rows

- GIVEN a file with two identical rows
- WHEN the user imports it twice
- THEN the account has two transactions with this content

#### Scenario: One more identical row

- GIVEN a file with two identical rows that was imported
- WHEN the user adds a third one at any place and imports the file again
- THEN one transaction is added

#### Scenario: The content of a row is changed in the file

- GIVEN a file that was imported
- WHEN the user changes the amount of one row in the file and imports it again
- THEN one transaction with the new amount is added
- AND the transaction with the old amount is unchanged

#### Scenario: A transaction was edited after the import

- GIVEN a file that was imported, and a transaction of it whose amount, date and category the user then changed
- WHEN the user imports the file again, with a new row at the start
- THEN only the new row is added
- AND the edited transaction keeps its changes

#### Scenario: A category was renamed after the import

- GIVEN a file with rows in "Food" that was imported, and the category "Food" that the user then renamed to "Groceries"
- WHEN the user imports the file again, unchanged or with a new row of another category
- THEN no row of "Food" is added
- AND neither the preview nor the import names or creates a category "Food"

#### Scenario: A transaction that was entered by hand

- GIVEN a transaction that the user entered by hand
- WHEN the user imports a file with a row of the same content
- THEN the row is added

### Requirement: Transactions that were imported with an old key stay known

Transactions that were imported while the key held the position of the row SHALL get the new key once, when the API first starts with this version. The conversion SHALL change nothing but the key, and SHALL give no key to a transaction without one. When the old key does not prove the content of a transaction, because the transaction was edited or its category was renamed, moved or replaced, the transaction SHALL keep its old key, and its row SHALL still be known, at any position in the file. The system SHALL look for an old key at the positions 0 to 2999, the ones an import accepted when the old keys were made, also when the row limit of an import changes.

#### Scenario: The keys are converted

- GIVEN transactions with an old key, some of them edited, and transactions without a key
- WHEN the conversion runs
- THEN every transaction whose old key proves its content has the new key of its row
- AND an edited transaction keeps its old key, and a transaction without a key still has none
- AND no other value of any transaction or category has changed

#### Scenario: The same file after the conversion

- GIVEN a file that was imported with old keys, an edited transaction of it and a renamed category
- WHEN the conversion has run and the user imports the same file again
- THEN no transaction and no category is added

#### Scenario: An edited file after the conversion

- GIVEN a file that was imported with old keys, an edited transaction of it and a renamed category
- WHEN the conversion has run and the user imports the file with a new row at the start
- THEN only the new row is added

#### Scenario: Identical rows after the conversion

- GIVEN a file with three identical rows that was imported with old keys, and one of the three transactions edited
- WHEN the conversion has run and the user imports the same file, and then a file with a fourth identical row
- THEN the first import adds nothing and the second one adds one transaction

#### Scenario: The row limit of an import changes

- GIVEN a transaction that keeps the old key of position 2999, and a row limit of an import that is lower than 3000
- WHEN the user imports a file with the row of this transaction at another position
- THEN the row is known and no transaction is added

### Requirement: An imported transaction gets the category of its own row

The import of a file and the boot seed SHALL find a main category by its name and type, and a subcategory by its parent, name and type. The type SHALL be the type of the row. When there is no such category, the system SHALL create it. It SHALL NOT link a transaction to a category of another type, nor to a subcategory of another parent.

#### Scenario: One subcategory name under two parents

- GIVEN a file with an expense in "Food / Other" and an expense in "Transport / Other"
- WHEN it is imported, or seeded at the start
- THEN there are two subcategories "Other", one under "Food" and one under "Transport"
- AND each transaction is linked to the one under its own parent

#### Scenario: One name as income and as expense

- GIVEN a file with an expense and an income in the category "Gifts"
- WHEN it is imported, or seeded at the start, with either row first
- THEN there are two main categories "Gifts", one for expenses and one for income
- AND each transaction is linked to the one of its own type

#### Scenario: One subcategory name with both types under one parent name

- GIVEN a file with an expense and an income in "Gifts / Family"
- WHEN it is imported, or seeded at the start
- THEN each main category "Gifts" has a subcategory "Family" of its own type
- AND each transaction is linked to the subcategory of its own type

#### Scenario: The name exists already with the other type

- GIVEN an account with the expense category "Gifts"
- WHEN a file with an income in "Gifts" is imported
- THEN an income category "Gifts" is created and the transaction is linked to it
- AND the expense category is unchanged

#### Scenario: The subcategory exists already under another parent

- GIVEN an account with the subcategory "Food / Other"
- WHEN a file with an expense in "Transport / Other" is imported
- THEN a subcategory "Other" is created under "Transport" and the transaction is linked to it

#### Scenario: The categories exist already

- GIVEN an account with the expense categories "Food" and "Food / Other"
- WHEN a file with an expense in "Food / Other" is imported
- THEN no category is created and the transaction is linked to the existing subcategory

### Requirement: The preview names every category that the import creates

The preview SHALL list one name for each main category and one for each subcategory that an import of the same file would create while the account does not change. A name SHALL be in a list as many times as categories with that name would be created.

#### Scenario: The file repeats a name

- GIVEN an empty account and a file with expenses in "Food / Other" and "Transport / Other" and an income in "Food"
- WHEN the user previews the file and then imports it
- THEN the preview lists the main categories "Food", "Food" and "Transport" and the subcategories "Other" and "Other"
- AND the import creates exactly these

#### Scenario: A name exists under another parent

- GIVEN an account with the subcategory "Food / Other"
- WHEN the user previews a file with an expense in "Transport / Other"
- THEN the preview lists the main category "Transport" and the subcategory "Other"
- AND the import creates exactly these

#### Scenario: A name exists with the other type

- GIVEN an account with the expense categories "Gifts" and "Gifts / Family"
- WHEN the user previews a file with an income in "Gifts / Family"
- THEN the preview lists the main category "Gifts" and the subcategory "Family"
- AND the import creates exactly these

#### Scenario: The boot seed creates what the preview names

- GIVEN an account and the rows of a file with repeated names
- WHEN the rows are previewed and then seeded for this account
- THEN the seed creates exactly the categories of the preview

### Requirement: A command counts the transactions with a wrong link

The API SHALL have a command that counts, over all accounts, the transactions whose type differs from the type of their category, and the transactions whose import key proves another parent than the one of their subcategory. The key proves a main category by its name and type, so a parent with the same name and the other type is another parent. A transaction that is wrong in both ways SHALL be in both counts. The command SHALL print one count for each kind, and one for the imported transactions in a subcategory whose key proves no parent. It SHALL print no name, amount or id, and SHALL change no data.

#### Scenario: Every link is right

- GIVEN a database with transactions that are linked to the category of their row
- WHEN the command runs
- THEN it prints 0 for each kind of wrong link and for the links that cannot be proved
- AND no row of the database has changed

#### Scenario: A wrong link of each kind

- GIVEN a database with right links, one income that is linked to an expense category, and one expense of "Food / Other" that is linked to "Transport / Other"
- WHEN the command runs
- THEN it prints 1 for the other type and 1 for the other parent
- AND no row of the database has changed

#### Scenario: The parent has the right name and the other type

- GIVEN an account with the main category "Gifts" as income and as expense, and an imported income of "Gifts / Family" in an income subcategory "Family" under the expense category "Gifts"
- WHEN the command runs
- THEN it prints 0 for the other type and 1 for the other parent

#### Scenario: The subcategory and its parent have the other type

- GIVEN the same two main categories, and an imported income of "Gifts / Family" in an expense subcategory "Family" under the expense category "Gifts"
- WHEN the command runs
- THEN it prints 1 for the other type and 1 for the other parent

#### Scenario: The key proves nothing

- GIVEN an imported transaction in a subcategory whose amount was edited after the import
- WHEN the command runs
- THEN the transaction is not counted as a wrong link
- AND it is counted as one that cannot be proved

### Requirement: Imports of one user at the same moment run one after the other

The system SHALL run the imports of one user one after the other, and an import that waits SHALL NOT fail because of the wait. An import SHALL see the rows and categories of the imports that ended before it. Imports of different users SHALL NOT wait for each other.

#### Scenario: Two files with the same new categories in another order

- GIVEN two files of one user that name the same new categories in opposite order
- WHEN the user imports both at the same moment
- THEN both imports succeed
- AND the account has the rows of both files, and each category once

#### Scenario: The same file twice at the same moment

- GIVEN a file with new rows
- WHEN the user imports it twice at the same moment
- THEN both imports succeed, one adds all rows and the other reports all of them as duplicates
- AND the account has each row once

#### Scenario: The first import takes longer than the limit of a statement

- GIVEN an import that waits for another import of the same user
- WHEN the other import ends only after the time limit that the API sets for one database statement
- THEN the import that waited succeeds

#### Scenario: Another user imports

- GIVEN an import of one user that has not ended
- WHEN another user imports a file
- THEN the second import ends while the first one is still running

### Requirement: An import with an out-of-date preview is rejected

The preview SHALL return a token for the user, the content of the file and the values that the preview shows. When an import has a token, the system SHALL store its rows only if the preview of the token describes what the import does: the number of new rows and of duplicates, and the categories and subcategories it creates. Otherwise it SHALL answer 409 and change no data. This SHALL also hold for a change that happens while the import waits or runs. A token SHALL NOT be accepted for a file with another content or for another user. An import without a token SHALL NOT be compared with a preview.

#### Scenario: Nothing changed

- GIVEN the preview of a file with new and known rows
- WHEN the user imports the file with the token of the preview
- THEN the import adds the rows and categories that the preview named

#### Scenario: A row of the file became known

- GIVEN the preview of a file with new rows
- WHEN one of these rows is imported from another file, and the user then imports the first file with the token
- THEN the answer is 409
- AND the import has added no transaction and no category

#### Scenario: A known row is new again

- GIVEN the preview of a file with a known row
- WHEN the user deletes the transaction of this row and then imports the file with the token
- THEN the answer is 409
- AND the import has added no transaction and no category

#### Scenario: A category changed

- GIVEN the preview of a file, which names a category to create
- WHEN the user creates this category by hand and then imports the file with the token
- THEN the answer is 409
- AND the import has added no transaction and no category

#### Scenario: The data changes while the import waits

- GIVEN an import with a token that waits for another import of the same user
- WHEN the other import adds a row of the same file and ends
- THEN the answer of the import that waited is 409
- AND it has added no transaction and no category

#### Scenario: A category appears while the import runs

- GIVEN an import with a token that has started to write
- WHEN a category that the preview named as one to create is created by another request before the import creates it
- THEN the answer of the import is 409
- AND it has added no transaction and no category

#### Scenario: A change that does not touch the result

- GIVEN the preview of a file
- WHEN the user adds a transaction by hand in a category that is not in the file, and then imports the file with the token
- THEN the import adds the rows that the preview named

#### Scenario: An import without a token

- GIVEN the preview of a file, and a change of the data after it
- WHEN the user imports the file without a token
- THEN the import adds the rows that are new at this moment

#### Scenario: The token of another file

- GIVEN two files with different amounts whose previews show the same values
- WHEN the user imports the second file with the token of the first one
- THEN the answer is 409 and no data has changed

#### Scenario: The token of another user

- GIVEN two users whose previews of the same file show the same values
- WHEN the second user imports the file with the token of the first one
- THEN the answer is 409 and no data has changed

#### Scenario: The token is not a text

- GIVEN a request with two values for the token
- WHEN the import is started
- THEN the answer is 400 and no data has changed

### Requirement: An import whose category is deleted while it runs is refused

When a category or a subcategory that an import needs is deleted by another request before the import has stored its rows, and the import cannot go on without it, the system SHALL store no transaction and no category of the file, and SHALL answer 409 with the code `CONFLICT` and a message that asks the user to preview the file again. This SHALL hold for an import with and without the token of a preview. The import screen SHALL show the message of an out-of-date preview and the new preview, as for every other 409 of an import. Any other refusal of the database SHALL still be answered with 500.

#### Scenario: A category is deleted after the preview and before the import

- GIVEN the preview of a file with a row of the existing category "Food"
- WHEN "Food" is deleted and the user then imports the file with the token of the preview
- THEN the answer is 409 with the code `CONFLICT`
- AND the import has added no transaction and no category

#### Scenario: A main category is deleted before the import reads the categories

- GIVEN an import that waits to create a category, of a file with a row in a subcategory of the existing category "Food"
- WHEN "Food" is deleted and the import goes on
- THEN the answer is 409 with the code `CONFLICT`
- AND the import has added no transaction and no category

#### Scenario: A main category is deleted before the import creates its subcategory

- GIVEN an import that has read the category "Food" and waits while it creates the subcategories of the file, one of them in "Food"
- WHEN "Food" is deleted and the import goes on
- THEN the answer is 409 with the code `CONFLICT`
- AND the import has added no transaction and no category

#### Scenario: A category is deleted before the import resolves its rows

- GIVEN an import that waits while it creates a subcategory, of a file that also has a row of the existing category "Food"
- WHEN "Food" is deleted and the import goes on
- THEN the answer is 409 with the code `CONFLICT`
- AND the import has added no transaction and no category

#### Scenario: A category is deleted between two batches of rows

- GIVEN an import that waits while it stores its first batch of rows, of a file whose second batch has a row of the existing category "Food"
- WHEN "Food" is deleted and the import goes on
- THEN the answer is 409 with the code `CONFLICT`
- AND the import has added no transaction and no category

#### Scenario: An import without a token

- GIVEN an import without the token of a preview that waits while it stores its first batch
- WHEN a category of its second batch is deleted and the import goes on
- THEN the answer is 409 with the code `CONFLICT`
- AND the import has added no transaction and no category

#### Scenario: The user previews again

- GIVEN the preview of a file on the import screen
- WHEN the import is answered with 409
- THEN the screen says that the data changed after the preview and that nothing was imported, in English and in Ukrainian
- AND it shows a new preview of the same file
