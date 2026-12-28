## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: The import and the boot seed use one check of a row

The import of a file, its preview and the boot seed SHALL accept and refuse the same rows. A row SHALL be an object with these fields:

- `Date`: a day that exists, as `MM/DD/YYYY` or `YYYY-MM-DD`, with or without a time after a space
- `Category`: a text that is not empty
- `Type`: `Expense` or `Income`, in any letter case
- `Amount`: a number that is greater than 0 after it is rounded to two decimal places, with at most 12 digits before the decimal point
- `Currency`: a known ISO 4217 code
- `Subcategory`: a text, or nothing

The system SHALL NOT read an unknown type as an expense. For every wrong field the error SHALL name the number of the row, counted from 1, and the field. An import and its preview SHALL report the first 50 errors and, next to them, the total number of errors of the file; the seed SHALL report all of them. When a row is wrong, nothing of the file SHALL be stored.

#### Scenario: A wrong field in an import

- GIVEN a file with a wrong value in one of the six fields of a row
- WHEN the user imports it
- THEN the import is refused, and the error names the row and the field
- AND no row of the file is stored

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
