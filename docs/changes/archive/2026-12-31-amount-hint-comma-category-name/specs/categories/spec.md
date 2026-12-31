## ADDED Requirements

### Requirement: The closed category picker shows the whole name of the chosen category

The closed category picker of the transaction form, of the recurring transaction form and of the transaction filters SHALL show the whole name of the chosen category, with the name of its main category before it. A name that does not fit on one line SHALL continue on the next lines inside the field, also when it has no space, and the page SHALL NOT scroll sideways. The user SHALL NOT need to open the list, to point at the field or to focus it to read the name. In the two forms the accessible name of the field SHALL hold the whole name too. A field whose name fits on one line SHALL keep the height of the other fields.

#### Scenario: A long name in a form

- GIVEN the transaction form or the recurring transaction form, on a desktop or on a phone
- WHEN the user chooses a subcategory whose name does not fit on one line together with the name of its main category
- THEN the closed field shows both names in full, inside its border
- AND the names stay in full when the pointer is on the field and when the field has the focus of the keyboard
- AND the page has no sideways scroll

#### Scenario: A long name without a space

- GIVEN a main category and a subcategory of it, each with a name of 100 letters without a space
- WHEN the user chooses the subcategory in one of the two forms
- THEN the closed field shows both names in full, inside its border

#### Scenario: A screen reader reads a long name

- GIVEN one of the two forms with a chosen category whose name does not fit on one line
- WHEN a screen reader reads the category field
- THEN its name is "Category, " with the whole text of the field

#### Scenario: The list opens under a higher field

- GIVEN the transaction form with a chosen category whose name takes several lines
- WHEN the user opens the list
- THEN the list is under the field and does not cover the name

#### Scenario: A long name in the filters

- GIVEN the transaction list on a phone
- WHEN the user filters it by a category whose name does not fit on one line
- THEN the closed field shows the whole name inside its border

#### Scenario: A short name

- GIVEN one of the two forms
- WHEN the chosen category fits on one line
- THEN the category field is as high as the other fields
