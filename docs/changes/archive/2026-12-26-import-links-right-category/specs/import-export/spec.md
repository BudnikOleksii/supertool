## ADDED Requirements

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
