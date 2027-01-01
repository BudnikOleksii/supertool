## ADDED Requirements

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
