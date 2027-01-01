# Recipes with the steps of cooking

Concept: #502

Brief: `docs/product/health-and-food/brief.md`, the first part of "Later".

## Problem

A person who cooks at home keeps recipes in notes, in chats and in their head, and looks for them every time. When they want to record what they cooked, they also add up the ingredients by hand, divide by the portions and type the result in as a dish.

## Goals

- A person writes a recipe down once, with its ingredients and the steps of cooking, and finds it again.
- A person opens a recipe and cooks from it.
- A person sees the calories of what they cooked without a calculator, when the ingredients have calories.
- A person records the cooked food in the diary as quickly as any other dish.

## Non-goals

- Photos, timers, an import of recipes from a website, and scaling a recipe to another number of portions. The owner: not for now.
- The other parts of "Later" in the brief: the PWA and the phone, reminders, an AI chat that saves recipes, activity, export, a shopping list and the stock at home.
- A ready-made food database or any outside service; protein, fat and carbohydrates; sharing a recipe with other people.
- A history of every time something was cooked.

## Decisions

An "item of the list" is a dish or a product in the list of the page "Dishes". The "yield" is how much comes out of a recipe.

| # | Question | Answer | Source |
|---|---|---|---|
| 1 | What is a recipe for? | For the instructions of cooking first. The calories come with it. | owner, in a session, 2027-01-01 (concept #502) |
| 2 | Where does a recipe live? | On a page of its own, "Recipes". In the diary it is chosen together with the dishes. | owner, the same |
| 3 | How are the steps written? | Numbered, each in a field of its own, not one large text. | owner, the same |
| 4 | Are calories required? | No. A recipe can be saved with only ingredients and steps. It can be recorded once its calories can be worked out. | owner, the same |
| 5 | Does every ingredient need an exact amount? | No, "salt to taste" is allowed and does not count in the calories. | owner, the same |
| 6 | What happens to the dishes that exist? | A recipe can be added to one of them, so there is no second copy. | owner, the same |
| 7 | Where do the calories of an ingredient come from? | From the list of dishes and products, so they are typed in once. | owner, the same |
| 8 | How is the yield given? | As a number of portions or as the weight of the cooked food, chosen for each recipe. | owner, the same |
| 9 | What does a correction of an ingredient's calories change? | All recipes that use it. Past days stay as they are. | owner, the same |
| 10 | When are the calories rounded? | Once, per portion or per 100 g. 1000 kcal in 3 portions are 333 per portion, and three portions are recorded as 999. | owner, the same |
| 11 | What comes later? | Photos, timers, import, scaling. | owner, the same |

## Assumptions

Shown to the owner in the same session, without an objection:

- When an item of the list is deleted, the recipes that use it keep its name and calories.
- An amount is in grams or in portions (2 eggs), without spoons and cups. The weight is usually raw, and the person enters the weight of the cooked food.
- A recipe is not an ingredient of another recipe.
- The calories of a recipe cannot be overwritten by hand.

Details that follow from the decisions. The owner was not asked about them one by one:

- **An amount without calories.** "Flour, 200 g" without an item of the list keeps the calories of the whole recipe unknown, and the page names it. Otherwise the total would be too low without a word. Only an ingredient without an amount is left out.
- **The dish of a recipe.** When the calories of a recipe can be worked out for the first time, a dish with its name and calories joins the list of dishes. That dish is what the diary records.
- **When the calories cannot be worked out any more**, the dish keeps its last ones, and they can be typed by hand like those of any dish until they can be worked out again.
- **One name.** A recipe and its dish have the same name. A change in one place changes both.
- **Deleting a recipe** leaves its dish in the list as an ordinary one. **Deleting a dish** that has a recipe is not possible while the recipe exists: the steps would be lost by accident.
- **A change of the measure** of an item, from "per portion" to "per 100 g" or back, makes the amounts in recipes meaningless. Those recipes keep the old measure and calories, as after a deletion.
- **Bounds.** A name: 1 to 100 characters. At most 50 ingredients and 50 steps; a step has 1 to 1000 characters. Grams: 1 to 10000, whole. Portions: more than 0 and at most 100, with at most two decimals. The cooked weight: 1 to 100000 g, whole. A recipe has a name and at least one ingredient or step.
- **A result above 10000 kcal** per portion or per 100 g counts as "cannot be worked out", because a dish cannot hold it. The page says so.
- **Half a calorie** is rounded up, as in the diary. The calories of one ingredient and the total are shown rounded too, so the shown ones may add up to slightly more than the shown total. The calories of the recipe always come from the exact sum.

## How it works

**Writing down.** "Recipes" is a page in the sidebar. "New recipe" opens a page with a name, a list of ingredients and a list of steps. Both lists grow one field at a time, and their items can be moved up and down.

**Cooking.** A press on a recipe opens it for reading: the ingredients with their amounts, then the numbered steps in text larger than on the other pages. Nothing has to be pressed while cooking.

**Calories.** An ingredient can be taken from the list of dishes and products, or added to that list on the spot. With an amount for each and the yield, the recipe shows its calories in total and per portion or per 100 g, already while it is written. When something is missing, the page says what.

**Recording.** As soon as the calories are known, the recipe is offered in the diary among the dishes, with the ones recorded most at the top. Nothing else changes in the diary.

**A dish that exists.** "Add recipe" on a dish opens the same form with its name. The dish keeps its place in the diary; its calories stay as typed until the recipe can work them out.

**Corrections.** Correcting the calories of an item corrects every recipe that uses it. Entries of the diary keep the calories they were recorded with.

**Existing data.** Dishes, entries and limits stay as they are. Money Tracker is not touched.

## Architecture impact

Small: no new layer, adapter, vendor or pattern. The API gets a module `recipes` in the structure of `dishes`, and the frontend gets slices and screens in the existing packages. The architecture document describes the code as it is, so each story adds its own rows to §4 and §15 of `docs/architecture/target-architecture.md`. This pull request changes nothing there.

## Stories

No story touches a risky path of `afk.config.json`. Stories 01, 04 and 07 may bring a migration.

| Story | Result | Depends on |
|---|---|---|
| `01-recipes-api` | The API stores recipes with ingredients and steps | none |
| `02-write-and-read-a-recipe` | A person writes a recipe down and cooks from it | 01 |
| `03-change-and-find-recipes` | A person changes, deletes and finds recipes | 02 |
| `04-recipe-calories-api` | The API works out the calories of a recipe and makes its dish | 01 |
| `05-dish-of-a-recipe` | The page "Dishes" shows which dishes come from a recipe | 02, 04 |
| `06-recipe-calories-on-the-pages` | A person sees the calories of a recipe and records it in the diary | 03, 05 |
| `07-recipe-for-an-existing-dish` | A person adds a recipe to a dish they already have | 06 |
