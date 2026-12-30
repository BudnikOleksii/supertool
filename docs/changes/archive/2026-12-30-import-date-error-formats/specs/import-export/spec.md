# Import and export

## MODIFIED Requirements

### Requirement: The import and the boot seed use one check of a row

The import of a file, its preview and the boot seed SHALL accept and refuse the same rows. A row SHALL be an object with these fields:

- `Date`: a day that exists, as `MM/DD/YYYY` or `YYYY-MM-DD`, with or without a time after a space
- `Category`: a text that is not empty
- `Type`: `Expense` or `Income`, in any letter case
- `Amount`: a number that is greater than 0 after it is rounded to two decimal places, with at most 12 digits before the decimal point
- `Currency`: a known ISO 4217 code
- `Subcategory`: a text, or nothing

The system SHALL NOT read an unknown type as an expense. For every wrong field the error SHALL name the number of the row, counted from 1, and the field. The error for `Date` SHALL say that the day has to exist and SHALL name both accepted formats, `MM/DD/YYYY` and `YYYY-MM-DD`. An import and its preview SHALL report the first 50 errors and, next to them, the total number of errors of the file; the seed SHALL report all of them. When a row is wrong, nothing of the file SHALL be stored.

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
- THEN it is refused with the same error text for the row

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
