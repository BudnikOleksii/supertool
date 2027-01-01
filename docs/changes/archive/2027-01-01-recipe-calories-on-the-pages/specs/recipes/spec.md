## ADDED Requirements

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
