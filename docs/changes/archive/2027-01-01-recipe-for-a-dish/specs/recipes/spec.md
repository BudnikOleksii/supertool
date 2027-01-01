## MODIFIED Requirements

### Requirement: A recipe has a dish

When the calories of a recipe without a dish become known, the system SHALL add a dish with the name of the recipe, its measure and its calories to the dishes of the person. Later changes of the recipe SHALL change the same dish. When the calories are not known any more, the dish SHALL keep its last ones. Deleting the recipe SHALL leave the dish as an ordinary one.

#### Scenario: The first known calories

- GIVEN a recipe with a counted ingredient and no yield
- WHEN the person adds a yield
- THEN the list of dishes holds a dish with the name and the calories of the recipe

#### Scenario: The recipe is deleted

- GIVEN a recipe with a dish
- WHEN the person deletes the recipe
- THEN the dish stays in the list and can be changed and deleted

## ADDED Requirements

### Requirement: A dish of the list gets a recipe

A new recipe MAY name a dish of the person that becomes its dish. The dish SHALL take the name of the recipe, and no second dish SHALL appear. It SHALL keep its typed calories and measure, which can still be changed by hand, until the calories of the recipe are known; these then replace them. Its place among the dishes recorded most and its past entries SHALL stay. The system SHALL answer 409 when the dish has a recipe already, also when two requests come at the same moment, and when it is an ingredient of a recipe; 404 when it is unknown or belongs to another person; 400 when the recipe has it as its own ingredient. A refused request SHALL change nothing.

#### Scenario: A dish that is in the diary

- GIVEN the dish "Borscht", 250 kcal per portion, with an entry in the diary
- WHEN the person stores a recipe for it with 310 kcal per portion
- THEN the list holds one "Borscht" with 310 kcal per portion, and the entry keeps its calories

#### Scenario: Two recipes at the same moment

- GIVEN a dish without a recipe
- WHEN two requests store a recipe for it at the same moment
- THEN one recipe is stored, and the other request gets 409

### Requirement: The form of a new recipe can be for a dish

"Add recipe" of a dish SHALL open the form of a new recipe with the name of the dish filled in and say which dish it is for. The form SHALL NOT offer this dish as an ingredient. When the calories of the recipe are known and the dish still has typed ones, the form SHALL show the calories of the dish now and after the save. Leaving the form SHALL change nothing. When the dish cannot get a recipe or cannot be read, the page SHALL say so instead of the form. When the API refuses the save because of the dish, the form SHALL give the reason and keep everything that was typed.

#### Scenario: The calories before the save

- GIVEN the form for "Borscht", 250 kcal per portion
- WHEN the ingredients and the yield give 310 kcal per portion
- THEN the form shows 250 kcal per portion for now and 310 kcal per portion for after the save

#### Scenario: A recipe was added in another tab

- GIVEN the form for a dish that got a recipe in another tab
- WHEN the person saves
- THEN the form says that the dish has a recipe already, and the typed values stay
