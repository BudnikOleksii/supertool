## ADDED Requirements

### Requirement: The page shows the dishes with their calories

The page `/dishes` of Health and Food, "Dishes" in the sidebar, SHALL show one page of 50 dishes sorted by name, each with its calories and their measure. It SHALL open before the onboarding of Money Tracker is finished. A page after the last one SHALL open the last one.

#### Scenario: Two measures

- GIVEN a person with "Borscht", 250 kcal per portion, and "Cheese", 350 kcal per 100 g
- WHEN the person opens the page
- THEN the rows read "250 kcal per portion" and "350 kcal per 100 g"

#### Scenario: No dishes

- GIVEN a person without dishes
- WHEN the person opens the page
- THEN it says so and offers to add the first dish

#### Scenario: The list cannot be read

- GIVEN the API does not answer
- WHEN the person opens the page
- THEN it shows an error, and not the text about an empty list

### Requirement: The search of the page is in its address

A search field SHALL keep the dishes whose name contains the text and write the text to the address after a pause. A new search SHALL start at the first page.

#### Scenario: A search and a reload

- GIVEN a person with "Borscht" and "Salad"
- WHEN the person types "bor" and reloads the page
- THEN the field holds "bor" and the list holds only "Borscht"

#### Scenario: Nothing matches

- GIVEN a person with dishes
- WHEN no name contains the text
- THEN the page says that no dish was found, and does not offer to add the first one

### Requirement: One form adds and changes a dish

"Add dish" and "Edit" SHALL open the same form in a dialog above the list. The measure of a new dish SHALL be "per portion" until the person changes it. After a save the dialog SHALL close, the page SHALL name the saved dish, and the list SHALL show the page that holds it: in the current search when the name still matches, else without a search.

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

### Requirement: The form says what is wrong with a value

The form SHALL send no request while the name is missing or longer than 100 characters, or the calories are missing or not a whole number from 0 to 10000. Each wrong field SHALL show its message as its accessible description, and the first wrong one SHALL get the focus.

#### Scenario: Two wrong fields

- GIVEN an empty form
- WHEN the person saves it
- THEN both fields have a message, the name has the focus, and no request is sent

### Requirement: The page deletes a dish after a confirmation

"Delete" SHALL ask for a confirmation that names the dish. After the last dish of the last page is deleted, the page before it SHALL open, with the same search.

#### Scenario: A cancel

- GIVEN the open confirmation
- WHEN the person cancels it
- THEN the dish stays

### Requirement: A failed save or delete can be repeated

When a save or a delete fails, its dialog SHALL stay open with a message, and the typed values SHALL stay. While a request runs, its button SHALL be disabled and the dialog SHALL NOT close.

#### Scenario: The connection is lost

- GIVEN a filled-in form
- WHEN the connection is lost during the save, comes back, and the person saves again
- THEN the first try shows a message and keeps the values, and the second one saves the dish

#### Scenario: A double click

- GIVEN a filled-in form
- WHEN the person clicks "Save" twice
- THEN one request is sent
