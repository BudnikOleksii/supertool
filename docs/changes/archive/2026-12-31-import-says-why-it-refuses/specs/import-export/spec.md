## ADDED Requirements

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
