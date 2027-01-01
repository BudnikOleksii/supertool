## ADDED Requirements

### Requirement: The page offers a recipe for a dish

A dish SHALL say in every answer whether it is an ingredient of a recipe (`isIngredient`). A dish without a recipe SHALL have the link "Add recipe", which opens the form of a new recipe for it. For a dish that is an ingredient the link SHALL NOT be offered, and the row SHALL say why. After the deletion of its recipe a dish SHALL have the link again.

#### Scenario: An ingredient

- GIVEN the dish "Beetroot", an ingredient of a recipe
- WHEN the person opens the page
- THEN the row of "Beetroot" has no "Add recipe" and says that it is an ingredient
