## ADDED Requirements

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

Transactions that were imported while the key held the position of the row SHALL get the new key once, when the API first starts with this version. The conversion SHALL change nothing but the key, and SHALL give no key to a transaction without one. When the old key does not prove the content of a transaction, because the transaction was edited or its category was renamed, moved or replaced, the transaction SHALL keep its old key, and its row SHALL still be known, at any position in the file.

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
