# Recipes

## Purpose

A person keeps their own recipes: what goes into a dish and how to cook it, step by step. The recipes have pages in Health and Food: the list with a search, the form and the recipe for reading.

## Requirements

### Requirement: A person stores a recipe

The system SHALL store a recipe of the signed-in person on `POST /api/v1/recipes` and answer 201 with it. A recipe has a name of 1 to 100 characters, at most 50 ingredients and at most 50 steps of cooking, and at least one ingredient or step. The ingredients and the steps SHALL keep the order in which they were sent. An ingredient has a name of 1 to 100 characters and either an amount with a unit or neither of them: whole grams from 1 to 10000 (`grams`), or portions, more than 0 and at most 100 with at most two decimals (`portions`). A step is a text of 1 to 1000 characters and MAY hold line breaks. The spaces around a text SHALL be removed. Two recipes of one person MAY have the same name, and a recipe MAY name the same ingredient twice. A recipe SHALL be stored with all its ingredients and steps or not at all.

#### Scenario: A recipe is stored

- GIVEN a signed-in person
- WHEN the person stores "  Борщ  " with the ingredients "Сіль" without an amount, 300 grams of "Beetroot" and 0.5 portions of "Egg", and with some steps
- THEN the response is 201 with the name "Борщ", and the ingredients and the steps are in the order in which they were sent
- AND the recipe can be read by its id

#### Scenario: A recipe has only steps

- GIVEN a signed-in person
- WHEN the person stores a recipe without ingredients but with steps
- THEN the response is 201

#### Scenario: The ingredients cannot be written

- GIVEN a signed-in person without recipes
- WHEN the database refuses an ingredient of a new recipe
- THEN the response is 500, and the list of recipes stays empty

### Requirement: The API refuses wrong values of a recipe

The system SHALL answer 400 with `VALIDATION_ERROR`, name the field and store nothing when a value of a new or a changed recipe is outside the bounds of a recipe, an amount has no unit or a unit no amount, a text holds U+0000, or a field other than the yield is `null`. It SHALL refuse a recipe that has neither ingredients nor steps, also when a change would leave it so.

#### Scenario: A new recipe has a wrong or missing value

- GIVEN a signed-in person without recipes
- WHEN the person stores a recipe with one wrong or missing value
- THEN the response is 400 with `VALIDATION_ERROR` and a message about that field
- AND the list of recipes stays empty

#### Scenario: A change has a wrong value

- GIVEN a person with a recipe
- WHEN the person changes one field to a wrong value or to `null`
- THEN the response is 400 with `VALIDATION_ERROR`, and the recipe stays as it was

#### Scenario: A change would empty the recipe

- GIVEN a person with a recipe that has steps and no ingredients
- WHEN the person sends an empty list of steps
- THEN the response is 400 with `VALIDATION_ERROR`, and the recipe keeps its steps

#### Scenario: Two changes at once would empty the recipe

- GIVEN a person with a recipe that has ingredients and steps
- WHEN one request removes the ingredients and another one the steps at the same moment
- THEN one of them is answered with 200 and the other one with 400

### Requirement: A person reads their recipes

The system SHALL answer `GET /api/v1/recipes` with one page of the recipes of the person, each with its id, name and calories, and their total number. The order by name, the fixed order of recipes with the same name and the search text SHALL follow the rules of the dishes (`docs/specs/dishes/spec.md`). `GET /api/v1/recipes/:id` SHALL answer with one recipe with its ingredients and steps.

#### Scenario: Names in both alphabets

- GIVEN a person with the recipes "Яблуко", "ікра", "Їжа", "Ґуляш", "груша", "дині" and "apple"
- WHEN the person reads the list
- THEN the order is "груша", "Ґуляш", "дині", "ікра", "Їжа", "Яблуко", "apple"

#### Scenario: Recipes with the same name on two pages

- GIVEN a person with three recipes named "salad" in different letter cases and the recipe "Soup"
- WHEN the person reads two pages of three recipes
- THEN every recipe appears once, "Soup" is the last one, and both pages carry the total 4

#### Scenario: A search

- GIVEN a person with the recipes "Їжачок", "Морозиво 5%" and "Морозиво 50"
- WHEN the person searches for "їЖАЧ", and then for "5%"
- THEN the first answer holds only "Їжачок", and the second only "Морозиво 5%"

#### Scenario: A wrong search text

- GIVEN a signed-in person
- WHEN the search text is longer than 200 characters or holds U+0000
- THEN the response is 400 with `VALIDATION_ERROR`

### Requirement: A person changes a recipe

The system SHALL change the name, the ingredients, the steps or the yield of a recipe on `PATCH /api/v1/recipes/:id` and answer with the changed recipe. A field that is left out SHALL keep its value, and a list that is sent SHALL replace the stored one as a whole. A change SHALL be stored as a whole or not at all.

#### Scenario: One field is changed

- GIVEN a person with a recipe
- WHEN the person sends only a new name
- THEN the response holds the new name and the old ingredients and steps

#### Scenario: The ingredients are replaced

- GIVEN a person with a recipe of three ingredients
- WHEN the person sends a list of two ingredients
- THEN the recipe has only these two, in the order in which they were sent

#### Scenario: A part of a change cannot be written

- GIVEN a person with a recipe
- WHEN the person sends a new name, steps and ingredients, and the database refuses an ingredient
- THEN the response is 500, and the recipe has its old name, ingredients and steps

### Requirement: An ingredient comes from a dish

An ingredient MAY name a dish of the person by `dishId`. It then SHALL have the name, the measure and the calories of that dish, and follow its changes. Its amount SHALL be in portions for a dish per portion and in grams for a dish per 100 g; another unit SHALL be answered with 400. The dish of a recipe SHALL be refused as an ingredient with 400. An unknown dish, or one of another person, SHALL be answered with 404 and the places of these ingredients in the list. Nothing is stored in these cases.

#### Scenario: A dish of another person

- GIVEN a person with a dish
- WHEN another person stores a recipe with an own dish and that one as the second ingredient
- THEN the response is 404 and names `ingredientList.1.dishId`, and no recipe is stored

#### Scenario: A wrong unit

- GIVEN a recipe and a dish with calories per portion
- WHEN the person sends 100 grams of that dish as an ingredient
- THEN the response is 400, and the recipe stays as it was

### Requirement: An ingredient outlives its dish

When the dish of an ingredient is deleted or gets another measure, the ingredient SHALL keep the last name, measure and calories and SHALL NOT follow the dish any more. An ingredient that is sent with its `id` and the same name SHALL keep these values, also with another amount; a unit that does not fit the kept measure SHALL be answered with 400. With another name it is a new ingredient without calories. An ingredient that is sent without the `dishId` of a dish that still exists SHALL become a plain one without calories.

#### Scenario: The amount of a kept ingredient is changed

- GIVEN a recipe with 2 portions of "Egg", 80 kcal each, and the dish "Egg" is deleted
- WHEN the person saves the recipe with 3 portions of that ingredient
- THEN the ingredient has 240 kcal

### Requirement: A recipe has a yield

A recipe MAY have a `yield`: a number of portions, more than 0 and at most 100 with at most two decimals, or the weight of the cooked food in whole grams from 1 to 100000. `null` SHALL remove it. Another value SHALL be answered with 400.

#### Scenario: The yield is removed

- GIVEN a recipe with a yield of 2 portions
- WHEN the person sends the yield `null`
- THEN the recipe has no yield, and its calories are not known

### Requirement: The API calculates the calories of a recipe

The calories of a recipe are those of one portion, or of 100 g of the cooked food, by its yield. They SHALL be known when the recipe has a yield, at least one counted ingredient, and no ingredient with an amount but without calories. An ingredient is counted when it has an amount and calories. An ingredient without an amount does not count and does not stand in the way. The system SHALL divide the exact sum of the ingredients by the yield and round once, half up; it SHALL NOT add rounded values.

The answer with one recipe SHALL hold the calories of each counted ingredient, the total and the calories of the recipe, each rounded half up from its own exact value. When the calories are not known, it SHALL name every reason: `noYield`, `noCountedIngredient`, `ingredientWithoutCalories` or, for a result above 10000, `tooManyCalories`. The total SHALL be given whenever only the yield is missing or the result is too large. The list of recipes SHALL hold the calories and their measure, or `null`.

#### Scenario: Halves of a calorie

- GIVEN the dishes "Egg", 125 kcal per portion, and "Beetroot", 85 kcal per 100 g
- WHEN a recipe has 0.5 portions of the first and 150 g of the second
- THEN the ingredients have 63 and 128 kcal, and the total is 190

#### Scenario: Three portions

- GIVEN ingredients with 1000 kcal
- WHEN the recipe has a yield of 3 portions
- THEN its calories are 333 per portion

#### Scenario: A dish changes

- GIVEN two recipes with the dish "Egg", and an entry of the diary made from the dish of one of them
- WHEN the person changes the calories of "Egg"
- THEN both recipes and their dishes have the new calories, and the entry stays as it was

#### Scenario: A dish changes while a recipe is saved

- GIVEN a dish with 80 kcal
- WHEN one request changes it to 100 kcal and another one stores a recipe with it at the same moment
- THEN the recipe has the calories of 100 kcal, whichever request comes first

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

### Requirement: A person deletes a recipe

The system SHALL remove a recipe with its ingredients and steps on `DELETE /api/v1/recipes/:id` and answer 204. The deletion of the account SHALL remove all recipes of the person.

#### Scenario: One recipe is deleted

- GIVEN a person with two recipes
- WHEN the person deletes one of them
- THEN the response is 204, and the list holds only the other one

#### Scenario: The account is deleted

- GIVEN two persons with recipes
- WHEN one of them deletes the account
- THEN the recipes of that person are gone, and those of the other one stay

### Requirement: Only the owner reaches a recipe

The system SHALL answer 404 to a read, a change or a deletion of an unknown recipe or of one of another person, and SHALL change nothing. It SHALL answer 401 to every request without a session.

#### Scenario: The recipe of another person

- GIVEN a recipe of one person
- WHEN another person reads, changes or deletes it by its id
- THEN each response is 404, and the recipe stays as it was

#### Scenario: No session

- GIVEN a request without a session
- WHEN it reaches any endpoint of the recipes
- THEN the response is 401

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

### Requirement: An ingredient is chosen from the list of dishes

While the person types the name of an ingredient, the form SHALL offer the matching dishes of the whole list, each with its calories and measure, without the dishes of recipes. A choice SHALL link the ingredient, set the unit of its amount and move the focus to the amount. A name typed without a choice SHALL stay a plain name. A linked ingredient SHALL show the name, the calories and the measure as text; the name and the unit cannot be changed. "Remove the link" SHALL keep the name and the amount and take the calories away, also for an ingredient that kept its calories; such an ingredient carries a note that it no longer follows the list. When the list cannot be read, the form SHALL say so, and the ingredients can be typed.

#### Scenario: A choice

- GIVEN the dish "Egg", 80 kcal per portion
- WHEN the person types "eg" and chooses it with the keyboard
- THEN the ingredient shows "Egg" and "80 kcal per portion", its unit is portions, and the focus is on the amount

#### Scenario: The link is removed

- GIVEN a linked ingredient with an amount
- WHEN the person presses "Remove the link"
- THEN the name can be typed, the amount stays, and the calories are gone, also after a save

### Requirement: A new product is added from an ingredient

"New product" in an ingredient SHALL ask for a name, filled in with the typed one, a measure and the calories, with the rules of the form of a dish. After its save the product SHALL be in the list of dishes, be chosen in the ingredient and be offered in the other ones. The rest of the form SHALL stay as typed, and the recipe SHALL NOT be saved by it.

#### Scenario: A product that is missing in the list

- GIVEN a form with the ingredient "Flour"
- WHEN the person adds it as a new product with 350 kcal per 100 g
- THEN the ingredient is linked to it, and the page "Dishes" lists it

### Requirement: The form shows the calories before the save

The form SHALL have an optional yield in portions or in grams of the cooked food and show a message at a wrong value without a request. While the person types, it SHALL show the calories of each counted ingredient, the total and the calories per portion or per 100 g, worked out as the API does. While they are not known, the form and the page of the recipe SHALL name what is missing: the yield, an ingredient with calories, or the ingredients with an amount and no calories by name. A result above 10000 SHALL ask for a check of the yield. These are hints, and the recipe can be saved.

#### Scenario: The yield is missing

- GIVEN a form with 0.5 portions of an item with 125 kcal and 150 g of one with 85 kcal per 100 g
- WHEN the yield is empty
- THEN the form shows 63, 128 and a total of 190 kcal, and asks how much comes out

#### Scenario: An ingredient has no calories

- GIVEN a form with a yield and a linked ingredient
- WHEN the person types "Cabbage" with an amount
- THEN the form says that no calories are known for "Cabbage"

### Requirement: A refused ingredient is shown in its place

When a save fails because the dish of an ingredient was deleted, got another measure or got a recipe of its own, the form SHALL show the reason at that ingredient and keep everything that was typed. An ingredient without an amount counts no calories, so another measure of its dish SHALL NOT refuse the save.

#### Scenario: The dish was deleted in another tab

- GIVEN a form with two linked ingredients, and the dish of the second one is deleted in another tab
- WHEN the person saves the recipe
- THEN the second ingredient says that its item is gone, and a save without the link stores the recipe

### Requirement: The pages show the calories of a recipe

The page of a recipe SHALL show its yield, the calories of each counted ingredient, the total and the calories per portion or per 100 g. The list SHALL show the calories per portion or per 100 g, or nothing when they are not known. The confirmation of a deletion SHALL say that the dish of the recipe stays in the list of dishes. The diary SHALL offer the dish of a recipe among the other dishes, in the same order.

#### Scenario: A recipe in the diary

- GIVEN a recipe with 215 kcal per portion
- WHEN the person records 2 portions of it in the diary and then corrects the calories of an ingredient
- THEN the recipe shows its new calories, and the entry keeps 430 kcal
