## ADDED Requirements

### Requirement: A bad seed file is refused before the first write of the seed

The system SHALL check every row of the seed file before the seed writes anything, the operator included. When a row is wrong, the seed SHALL fail with an error that names the file and, for every wrong field, the row and the field.

#### Scenario: A wrong field in the seed file

- GIVEN a migrated database without an operator, and a seed file whose second row has an unknown type, an impossible date, an amount that is not positive, an empty category, an unknown currency or a subcategory that is not a text
- WHEN the seed runs
- THEN it fails with an error that names row 2 and the field
- AND the database has no user, no category and no transaction

#### Scenario: Several wrong rows

- GIVEN a seed file with 51 wrong rows
- WHEN it is loaded
- THEN the error names all of them

#### Scenario: The seed file of the repository

- GIVEN the seed file of the repository
- WHEN the seed runs on an empty database
- THEN all 1880 rows are stored with the same content and the same import keys as before this check
