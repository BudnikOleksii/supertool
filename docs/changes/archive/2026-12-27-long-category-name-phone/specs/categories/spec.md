## ADDED Requirements

### Requirement: The rows of the category list fit a phone

On a phone, the row of a category whose buttons do not fit next to its name SHALL show the buttons directly under the name, without an empty band between them. A row whose buttons fit SHALL stay on one line. The whole name SHALL be readable, and the page SHALL NOT scroll sideways. The rows of subcategories SHALL follow the same rule. A tap on the row of a main category outside its buttons SHALL open or close the category.

#### Scenario: The buttons do not fit next to the name

- GIVEN a main category "Дохід (програмування)" and a main category "Їжа"
- WHEN the user opens the category list on a phone, in English or in Ukrainian
- THEN the buttons of "Дохід (програмування)" are under its name
- AND the space between the name and the buttons is not larger than the space above the buttons in the row of "Їжа"

#### Scenario: A short name on a phone

- GIVEN a main category "Їжа"
- WHEN the user opens the category list on a phone
- THEN the name and the buttons are on one line

#### Scenario: A long name on a desktop

- GIVEN a main category "Дохід (програмування)" with a subcategory of the same name
- WHEN the user opens the category list on a desktop and opens the main category
- THEN in both rows the name and the buttons are on one line

#### Scenario: The longest name without a space

- GIVEN a main category and a subcategory of it, each with a name of 100 letters without a space
- WHEN the user opens the category list on a phone and opens the main category
- THEN both names and their buttons are inside their rows
- AND the page has no sideways scroll

#### Scenario: The area to tap of a row

- GIVEN a main category "Дохід (програмування)" whose buttons are under its name
- WHEN the user taps the free place next to the buttons on a phone
- THEN the category opens

#### Scenario: A subcategory with a long name

- GIVEN a main category with the subcategories "Чай" and "Дохід (програмування)"
- WHEN the user opens the main category on a phone, in Ukrainian
- THEN the buttons of "Дохід (програмування)" are directly under its name
- AND the name and the buttons of "Чай" are on one line
