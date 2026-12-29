## ADDED Requirements

### Requirement: The named parts of a screen keep a space of 4 px

The parts named in the scenarios below SHALL keep a space of 4 px.

#### Scenario: The sidebar

- GIVEN a signed-in user
- WHEN the user opens the group "Transactions" in the navigation
- THEN there are 4 px between two entries, between "Transactions" and its first page, and between two pages of the group

#### Scenario: The parts of a dashboard card

- GIVEN a range with transactions
- WHEN the user opens the dashboard
- THEN there are 4 px between the label and the amount of a figure, and between the label and the field of a filter
- AND there are 4 px between the text and the bar of a category, and between the two lines of a recent transaction

#### Scenario: The category list

- GIVEN a main category with two subcategories
- WHEN the user opens the category list and opens the main category
- THEN there are 4 px between the title and the description of the page, between "Edit" and "Delete" of a row, and between the two subcategories

#### Scenario: The view by category

- GIVEN a month in which two subcategories of one category have transactions
- WHEN the user opens the view by category and opens that category
- THEN there are 4 px between the two subcategories

#### Scenario: The transactions of one category

- GIVEN a category with a transaction in the month
- WHEN the user opens the page of the category
- THEN there are 4 px between the lines of the transaction, and between the icon and the text of "Back to categories"

#### Scenario: An imported file has several row errors

- GIVEN a user on the import page
- WHEN the user chooses a file, and its check finds several row errors
- THEN there are 4 px between the name and the size of the file, and between two errors

#### Scenario: An imported file has several groups of similar names

- GIVEN a user on the import page
- WHEN the user chooses a file, and its check finds several groups of similar names
- THEN there are 4 px between two groups

#### Scenario: The result in the onboarding

- GIVEN a user on the categories step of the onboarding
- WHEN the user adds the default categories
- THEN there are 4 px between the lines of the result

#### Scenario: A menu

- GIVEN a menu that opens from a button, such as "Export"
- WHEN the user opens it
- THEN there are 4 px between the border of the menu and its items

#### Scenario: The separators of the user menu

- GIVEN a signed-in user who has finished the onboarding
- WHEN the user opens the user menu
- THEN there are 4 px above and below each separator

#### Scenario: A field with several errors

- GIVEN a form field with two different errors
- WHEN the field shows them
- THEN there are 4 px between the two messages
