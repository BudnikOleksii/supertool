## ADDED Requirements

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

## MODIFIED Requirements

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
