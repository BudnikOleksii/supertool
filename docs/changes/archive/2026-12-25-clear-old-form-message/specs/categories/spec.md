# Categories

## MODIFIED Requirements

### Requirement: A user creates and changes a category in a form

The form SHALL take a name, a type and, optionally, a parent category of the same type. After a save the category list SHALL be shown. The name SHALL be unique among the categories with the same parent and type. The form SHALL check the name before it sends it: a name is required and is not longer than 100 characters without the spaces around it. When the server rejects the category, the form SHALL show a message and keep the typed values. The message of the last request SHALL go away as soon as the user submits the form again, before the new request ends, also when that submit breaks a rule of a field and sends no request. When the new request fails as well, its message SHALL be shown, also when it is the same one.

#### Scenario: A category is created

- GIVEN the form for a new category
- WHEN the user types a name and saves
- THEN the category list is shown with the new category

#### Scenario: A subcategory is created

- GIVEN a main income category "Side jobs"
- WHEN the user creates the income category "Tutoring" with the parent "Side jobs"
- THEN "Tutoring" is a subcategory of "Side jobs" in the list

#### Scenario: A category is renamed

- GIVEN a category "Pets"
- WHEN the user changes its name to "Animals" and saves
- THEN the list shows "Animals" and not "Pets"

#### Scenario: The name is empty or too long

- GIVEN the form of a category
- WHEN the user saves without a name, or with a name of 101 characters
- THEN the form names what is wrong with the name and sends nothing

#### Scenario: The name is taken

- GIVEN a main expense category "Pets"
- WHEN the user creates another main expense category "Pets"
- THEN the form shows "A category with this name already exists in this place."
- AND the typed name is still in the field

#### Scenario: The user saves again after an error

- GIVEN the category form with the message of a failed save
- WHEN the user saves again and the new request still runs
- THEN the form shows no message

#### Scenario: The next save breaks a rule of a field

- GIVEN the category form with the message of a failed save
- WHEN the user clears the name and saves
- THEN the old message is gone and the form shows "Enter a category name."
- AND no request is sent

#### Scenario: The next save fails as well

- GIVEN the category form with a typed name and the message of a failed save
- WHEN the user saves again and the new request fails, with the same or another reason
- THEN the form shows only the message of the new failure
- AND it keeps the typed name
