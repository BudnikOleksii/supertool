# Recipes

## Purpose

A person keeps their own recipes: what goes into a dish and how to cook it, step by step. So far the capability has an API and no page.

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

The system SHALL answer 400 with `VALIDATION_ERROR`, name the field and store nothing when a value of a new or a changed recipe is outside the bounds of a recipe, an amount has no unit or a unit no amount, a text holds U+0000, or a field is `null`. It SHALL refuse a recipe that has neither ingredients nor steps, also when a change would leave it so.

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

The system SHALL answer `GET /api/v1/recipes` with one page of the recipes of the person, each with its id and name, and their total number. The order by name, the fixed order of recipes with the same name and the search text SHALL follow the rules of the dishes (`docs/specs/dishes/spec.md`). `GET /api/v1/recipes/:id` SHALL answer with one recipe with its ingredients and steps.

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

The system SHALL change the name, the ingredients or the steps of a recipe on `PATCH /api/v1/recipes/:id` and answer with the changed recipe. A field that is left out SHALL keep its value, and a list that is sent SHALL replace the stored one as a whole. A change SHALL be stored as a whole or not at all.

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
