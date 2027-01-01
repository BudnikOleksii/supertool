## ADDED Requirements

### Requirement: A person changes a recipe in the form

The system SHALL offer "Edit" on the page of a recipe and open `/recipes/:id/edit` with the stored name, ingredients and steps in their order. The form works as the form of a new recipe. After a save the system SHALL open the recipe with the new values and say that it was saved. "Cancel" SHALL open the recipe and change nothing. When the recipe was deleted meanwhile, a save SHALL say that it no longer exists and keep what was typed.

#### Scenario: A step is changed

- GIVEN a stored recipe
- WHEN the person changes a step, adds an ingredient and saves
- THEN the recipe opens with both, and both are there after a reload

#### Scenario: Another tab has deleted the recipe

- GIVEN an open form of a recipe that was deleted in another tab
- WHEN the person saves it
- THEN the form says that the recipe no longer exists, and the typed text stays

### Requirement: A person deletes a recipe on its page

The system SHALL ask for a confirmation that names the recipe before it deletes it. After the deletion the list SHALL open without the recipe and say that it was deleted; a recipe that is already gone leads to the list as well. When the deletion fails, the dialog SHALL stay open with a message, and the person can try again.

#### Scenario: A confirmed deletion

- GIVEN a stored recipe
- WHEN the person presses "Delete" and confirms it
- THEN the list opens without the recipe and says that it was deleted

#### Scenario: A failed deletion

- GIVEN an open confirmation
- WHEN the deletion fails
- THEN the dialog stays open with a message, and a second try is possible

### Requirement: A person searches the recipes by name

The system SHALL keep the recipes whose name contains the text of the search field, without a difference between capital and small letters. The search SHALL be in the address, so a reload keeps it, and a new search SHALL start at the first page. When nothing matches, the page SHALL say so and SHALL NOT offer to write the first recipe.

#### Scenario: A search is reloaded

- GIVEN the recipes "Apple pie" and "Borscht"
- WHEN the person types "bor" into the search and reloads the page
- THEN the field holds "bor", and the list shows only "Borscht"

#### Scenario: Nothing matches

- GIVEN a person with recipes
- WHEN the search matches none of them
- THEN the page says that no recipe was found, without the offer to write the first one
