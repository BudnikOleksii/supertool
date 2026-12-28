## ADDED Requirements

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

## MODIFIED Requirements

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
