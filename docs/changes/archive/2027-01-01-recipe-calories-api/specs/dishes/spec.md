## ADDED Requirements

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

## MODIFIED Requirements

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
