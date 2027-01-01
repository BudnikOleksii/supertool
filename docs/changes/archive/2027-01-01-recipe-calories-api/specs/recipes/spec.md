## ADDED Requirements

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

When the calories of a recipe become known for the first time, the system SHALL add a dish with the name of the recipe, its measure and its calories to the dishes of the person. Later changes of the recipe SHALL change the same dish. When the calories are not known any more, the dish SHALL keep its last ones. Deleting the recipe SHALL leave the dish as an ordinary one.

#### Scenario: The first known calories

- GIVEN a recipe with a counted ingredient and no yield
- WHEN the person adds a yield
- THEN the list of dishes holds a dish with the name and the calories of the recipe

#### Scenario: The recipe is deleted

- GIVEN a recipe with a dish
- WHEN the person deletes the recipe
- THEN the dish stays in the list and can be changed and deleted

## MODIFIED Requirements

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
