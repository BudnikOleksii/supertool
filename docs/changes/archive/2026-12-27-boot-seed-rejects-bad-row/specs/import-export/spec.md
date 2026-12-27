## ADDED Requirements

### Requirement: The import and the boot seed use one check of a row

The import of a file, its preview and the boot seed SHALL accept and refuse the same rows. A row SHALL be an object with these fields:

- `Date`: a day that exists, as `MM/DD/YYYY` or `YYYY-MM-DD`, with or without a time after a space
- `Category`: a text that is not empty
- `Type`: `Expense` or `Income`, in any letter case
- `Amount`: a number that is greater than 0 after it is rounded to two decimal places, with at most 12 digits before the decimal point
- `Currency`: a known ISO 4217 code
- `Subcategory`: a text, or nothing

The system SHALL NOT read an unknown type as an expense. For every wrong field the error SHALL name the number of the row, counted from 1, and the field. An import SHALL report the first 50 errors; the seed SHALL report all of them. When a row is wrong, nothing of the file SHALL be stored.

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

### Requirement: The error about an amount says that the import rounds

The import SHALL round an amount to two decimal places, half up. The error text about an amount SHALL say that the amount has to be greater than 0 after this rounding, and SHALL NOT say that an amount with more decimal places is refused.

#### Scenario: An amount with three decimal places

- GIVEN a file with the amount `10.005`
- WHEN the user imports it
- THEN the transaction is stored with the amount `10.01`

#### Scenario: An amount that is not positive after the rounding

- GIVEN a file with the amount `0`, `-5`, `0.004` or `abc`
- WHEN the user imports it
- THEN the error of the row is `"Amount" must be a number greater than 0 after rounding to two decimal places`

## MODIFIED Requirements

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
