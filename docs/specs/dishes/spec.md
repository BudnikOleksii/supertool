# Dishes

## Purpose

A person keeps a list of their own dishes, each with the calories of one portion or of 100 g. The food diary makes its entries from these dishes. The first requirements describe the API, the last ones the page of the list in Health and Food.

## Requirements

### Requirement: A person stores a dish

The system SHALL store a dish of the signed-in person on `POST /api/v1/dishes` and answer 201 with it. A dish has a name of 1 to 100 characters, without the spaces around it, one measure (`portion` or `hundredGrams`) and the calories of that measure, a whole number from 0 to 10000. Two dishes of one person MAY have the same name.

#### Scenario: A dish is stored

- GIVEN a signed-in person
- WHEN the person stores "  Борщ  " with the measure `portion` and 250 calories
- THEN the response is 201 with the name "Борщ", the measure and the calories
- AND the dish can be read by its id

#### Scenario: Two dishes have the same name

- GIVEN a person with the dish "Salad"
- WHEN the person stores another dish "Salad"
- THEN the response is 201, and the list holds both

### Requirement: The API refuses wrong values of a dish

The system SHALL answer 400 with `VALIDATION_ERROR`, name the field and store nothing when a value of a new or a changed dish is not valid: a name that is empty after the spaces around it are removed, is longer than 100 characters or holds U+0000; an unknown measure; calories that are not a whole number from 0 to 10000; or `null` in any field.

#### Scenario: A new dish has a wrong or missing value

- GIVEN a signed-in person without dishes
- WHEN the person stores a dish with one wrong or missing value
- THEN the response is 400 with `VALIDATION_ERROR` and a message about that field
- AND the list of dishes stays empty

#### Scenario: A change has a wrong value

- GIVEN a person with a dish
- WHEN the person changes one field to a wrong value or to `null`
- THEN the response is 400 with `VALIDATION_ERROR`, and the dish stays as it was

### Requirement: A person reads their dishes by name

The system SHALL answer `GET /api/v1/dishes` with one page of the dishes of the person and their total number. The dishes SHALL be sorted by name in the order of the Ukrainian alphabet, Cyrillic before Latin, without a difference between capital and small letters; dishes with the same name SHALL have a fixed order among themselves. An optional search text of at most 200 characters SHALL keep the dishes whose name contains it, also without that difference; the spaces around it do not count, and `%` and `_` are ordinary characters.

#### Scenario: Names in both alphabets

- GIVEN a person with the dishes "Яблуко", "ікра", "Їжа", "Ґуляш", "груша", "дині" and "apple"
- WHEN the person reads the list
- THEN the order is "груша", "Ґуляш", "дині", "ікра", "Їжа", "Яблуко", "apple"

#### Scenario: Dishes with the same name on two pages

- GIVEN a person with three dishes named "salad" in different letter cases and the dish "Soup"
- WHEN the person reads two pages of three dishes
- THEN every dish appears once, "Soup" is the last one, and both pages carry the total 4

#### Scenario: A search

- GIVEN a person with the dishes "Їжачок", "Морозиво 5%" and "Морозиво 50"
- WHEN the person searches for "їЖАЧ", and then for "5%"
- THEN the first answer holds only "Їжачок", and the second only "Морозиво 5%"

#### Scenario: A wrong search text

- GIVEN a signed-in person
- WHEN the search text is longer than 200 characters or holds U+0000
- THEN the response is 400 with `VALIDATION_ERROR`

### Requirement: A person reads the dishes they record most first

With `sortBy=mostRecorded` the system SHALL answer `GET /api/v1/dishes` with the dishes in the order of their use: first the dishes with diary entries dated today or in the 30 days before it, the one with the most entries at the top and, when equal, the one with the latest entry; then all others by name. Today is the date in the time zone of the API. The search and the pages SHALL work as in the order by name, which stays the default. An unknown order SHALL be refused with 400.

#### Scenario: The edge of the 30 days

- GIVEN a dish with one entry of 30 days ago, and a dish with two entries of 31 days ago
- WHEN the person reads the dishes in the order of their use
- THEN the first dish is at the top
- AND the second one is among the others, by name

### Requirement: A person changes a dish

The system SHALL change the name, the measure or the calories of a dish on `PATCH /api/v1/dishes/:id` and answer with the changed dish. A field that is left out SHALL keep its value. The recipes that use the dish as an ingredient SHALL follow the change, stored together with it or not at all (`docs/specs/recipes/spec.md`).

#### Scenario: The recipes cannot be changed

- GIVEN a dish that is an ingredient of a recipe
- WHEN the person changes its calories and the database refuses the new calories of the recipe
- THEN the response is 500, and the dish and the recipe stay as they were

#### Scenario: One field is changed

- GIVEN a person with a dish
- WHEN the person sends only new calories
- THEN the response holds the new calories and the old name and measure

### Requirement: A person deletes a dish

The system SHALL remove a dish that belongs to no recipe on `DELETE /api/v1/dishes/:id` and answer 204. The deletion of the account SHALL remove all dishes of the person. The entries of the food diary that were made from the dish SHALL stay as they are (`docs/specs/food-diary/spec.md`).

#### Scenario: One dish is deleted

- GIVEN a person with two dishes
- WHEN the person deletes one of them
- THEN the response is 204, and the list holds only the other one

#### Scenario: The account is deleted

- GIVEN two persons with dishes
- WHEN one of them deletes the account
- THEN the dishes of that person are gone, and those of the other one stay

### Requirement: A dish can belong to a recipe

A dish SHALL say in every answer which recipe it belongs to (`recipeId`, or `null`) and whether its calories come from that recipe (`areCaloriesFromRecipe`). Such a dish SHALL have the same name as its recipe: a change of one changes the other. While the calories of the recipe are known, another measure or other calories SHALL be answered with 409 and change nothing. While they are not known, the dish can be changed like any other. A deletion of the dish SHALL be answered with 409 as long as the recipe exists. How a dish comes from a recipe: `docs/specs/recipes/spec.md`.

#### Scenario: Other calories

- GIVEN the dish of a recipe with known calories
- WHEN the person changes the calories or the measure of the dish, or deletes it
- THEN each response is 409 with `CONFLICT`, and the dish stays as it was

#### Scenario: Another name

- GIVEN the dish of a recipe
- WHEN the person changes the name of the dish
- THEN the recipe has the new name too

### Requirement: Only the owner reaches a dish

The system SHALL answer 404 to a read, a change or a deletion of an unknown dish or of one of another person, and SHALL change nothing. It SHALL answer 401 to every request without a session.

#### Scenario: The dish of another person

- GIVEN a dish of one person
- WHEN another person reads, changes or deletes it
- THEN each response is 404, and the dish stays as it was

#### Scenario: No session

- GIVEN no session
- WHEN any request about dishes is sent
- THEN the response is 401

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

### Requirement: The form says what is wrong with a value

The form SHALL send no request while the name is missing or longer than 100 characters, or the calories are missing or not a whole number from 0 to 10000. Each wrong field SHALL show its message as its accessible description, and the first wrong one SHALL get the focus.

#### Scenario: Two wrong fields

- GIVEN an empty form
- WHEN the person saves it
- THEN both fields have a message, the name has the focus, and no request is sent

### Requirement: The page shows the dishes that come from a recipe

A dish that belongs to a recipe SHALL be marked in the list with a link that opens the recipe. "Delete" SHALL NOT be offered for it, and the row SHALL say that the recipe has to be deleted first. While the calories come from the recipe, "Edit" SHALL offer the name alone, show the calories and the measure as text and say that they come from the recipe; a save SHALL send only the name. While the recipe does not know its calories, the form SHALL have all fields. When the API refuses a change or a deletion because the dish got a recipe in the meantime, the page SHALL say why and keep the typed values.

#### Scenario: A new name

- GIVEN the dish "Borscht" of a recipe with known calories
- WHEN the person opens "Edit", types "Green borscht" and saves
- THEN the dish and the recipe have the new name

#### Scenario: A recipe was added in another tab

- GIVEN the open form of a dish with new calories typed in
- WHEN the dish gets its calories from a recipe in another tab and the person saves the form
- THEN the form says that the calories come from the recipe, and the typed values stay

### Requirement: The page offers a recipe for a dish

A dish SHALL say in every answer whether it is an ingredient of a recipe (`isIngredient`). A dish without a recipe SHALL have the link "Add recipe", which opens the form of a new recipe for it. For a dish that is an ingredient the link SHALL NOT be offered, and the row SHALL say why. After the deletion of its recipe a dish SHALL have the link again.

#### Scenario: An ingredient

- GIVEN the dish "Beetroot", an ingredient of a recipe
- WHEN the person opens the page
- THEN the row of "Beetroot" has no "Add recipe" and says that it is an ingredient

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
