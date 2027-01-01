## ADDED Requirements

### Requirement: The page of recipes lists them

The system SHALL show the recipes of the signed-in person on `/recipes` of Health and Food, which the navigation names "Recipes", in pages of 50 sorted by name. A name SHALL open its recipe. Without a recipe the page SHALL offer to write the first one. When the recipes cannot be read, the page SHALL say so and SHALL NOT show an empty list. A page number after the last page SHALL open the last page.

#### Scenario: The first recipe

- GIVEN a person without recipes
- WHEN the person opens "Recipes" in the navigation
- THEN the page says that there is none and links to the form of a new recipe

#### Scenario: The recipes cannot be read

- GIVEN the API does not answer
- WHEN the person opens the page of recipes
- THEN the page shows an error and no empty list

### Requirement: A person writes a recipe in a form

The system SHALL offer the form of a new recipe on `/recipes/new` with a name, one empty ingredient in grams and one empty step. "Add ingredient" and "Add step" SHALL add an empty item at the end and move the focus into it. With 50 items the button SHALL be disabled and the page SHALL say why. Each item SHALL have buttons that move it up, move it down and remove it, and each button names its item. The numbers follow the order. After a move the focus SHALL stay on the moved item; after a removal it goes to the button that adds an item.

#### Scenario: A step is moved with the keyboard

- GIVEN a form with three steps
- WHEN the person presses "Move step 3 up" and then "Move step 2 up" with the keyboard alone
- THEN the last step is the first one, the steps are numbered again, and the focus is on "Move step 1 down"

#### Scenario: The list is full

- GIVEN a form with 50 steps
- WHEN the person looks at "Add step"
- THEN the button is disabled, and a text beside it names the limit

### Requirement: The form of a recipe stores what is typed once

The system SHALL leave out an ingredient without a name and an amount, and a step without a text. It SHALL show a message at each wrong field, and one message when the recipe has neither an ingredient nor a step, and SHALL then send no request. After a save the system SHALL open the recipe and say that it was saved; a reload SHALL NOT repeat the message. When a save fails, the form SHALL say so and keep everything that was typed. A second press during a save SHALL NOT store a second recipe.

#### Scenario: Empty items

- GIVEN a form with a name, one ingredient and an empty step between two steps
- WHEN the person saves it
- THEN the recipe has the ingredient and two steps

#### Scenario: Nothing to cook

- GIVEN a form with only a name
- WHEN the person saves it
- THEN the form says that a recipe needs one ingredient or one step, and no request is sent

#### Scenario: The connection is lost

- GIVEN a filled-in form
- WHEN the save fails because there is no connection
- THEN the form shows a message and the typed text, and a second try stores the recipe

### Requirement: A person reads a recipe

The system SHALL show on `/recipes/:id` the name, the ingredients with their amounts and the numbered steps in their order, in full and with their line breaks. An ingredient without an amount shows only its name, and a part without items is left out. The steps SHALL be an ordered list in a larger text than the body text of other pages. The address of an unknown recipe, or of one of another person, SHALL show the page "Recipe not found" with a link to the list.

#### Scenario: A stored recipe

- GIVEN a recipe with 300 g of beetroot, salt without an amount and a step of two lines
- WHEN the person opens it after a reload
- THEN the page shows "300 g" beside the beetroot, only the name of the salt, and the step on two lines

#### Scenario: The longest texts on a phone

- GIVEN a recipe with a name of 100 letters without a space and a step of 1000 characters
- WHEN the person opens it on a narrow screen
- THEN the page does not scroll sideways

#### Scenario: An unknown address

- GIVEN a signed-in person
- WHEN the person opens the address of a recipe that does not exist
- THEN the page says that it was not found and links to the list
