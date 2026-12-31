## MODIFIED Requirements

### Requirement: One form adds and changes a dish

"Add dish" and "Edit" SHALL open the same form in a dialog above the list. The measure of a new dish SHALL be "per portion" until the person changes it. After a save the dialog SHALL close, the page SHALL name the saved dish, and the list SHALL show the page that holds it: in the current search when the name still matches, else without a search. The message about the save SHALL show the whole name: a name that does not fit in one line wraps inside the message, also without spaces, and the page SHALL NOT scroll sideways.

#### Scenario: A new dish on another page of the list

- GIVEN a list of two pages
- WHEN the person saves a dish whose name belongs on the second page
- THEN the second page opens with the dish, and the message about the save stays

#### Scenario: A changed dish

- GIVEN the dish "Borscht", 250 kcal per portion
- WHEN the person opens "Edit", chooses "per 100 g", types 60 and saves
- THEN the row reads "60 kcal per 100 g"

#### Scenario: The keyboard alone

- GIVEN the open form, with the focus in the name
- WHEN the person moves with Tab, chooses the measure with an arrow key and confirms with Enter
- THEN the dish is saved

#### Scenario: A long name without spaces

- GIVEN the page of the dishes on a phone or on a desktop
- WHEN the person saves a dish with a name of 100 letters without a space
- THEN the whole name wraps inside the message about the save
- AND the page does not scroll sideways
