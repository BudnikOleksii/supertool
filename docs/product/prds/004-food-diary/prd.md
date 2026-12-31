# Food diary with a daily calorie limit

Concept: #458

Brief: `docs/product/health-and-food/brief.md`. This PRD covers its first version only.

## Problem

A person who watches their calories does not know how much they have already eaten today and guesses. Ready-made apps count it, but recording every dish takes long, so the diary is abandoned.

## Goals

- A person opens a second tool, Health and Food, from the list of tools, with the same account.
- A person records everything eaten in a day in 2 to 3 minutes in the evening, on a computer: own dishes, several in a row, and one-off food as a plain number of calories.
- A person sees how much is eaten today and how much is left of their own daily limit.
- A person corrects past days, and sees which days of a week are recorded and which stayed within the limit.

## Non-goals

- Recipes, a PWA and the phone, reminders, an AI chat, activity, export, a shopping list and the stock at home. They are in "Later" of the brief.
- A ready-made food database or any outside service; protein, fat and carbohydrates.
- A suggested limit, medical advice, burned calories added to the limit.
- Meals: a day is one list, without breakfast, lunch and dinner.
- A button "the day is complete".
- A screen to choose a tool after the sign-in.

## Decisions

An "entry" is one recorded item of a day. A "dish" is an item of the person's own list, from which entries are made.

| # | Question | Answer | Source |
|---|---|---|---|
| 1 | How does a person move between the tools, and do they sign in once? | One sign-in and one sign-out for both. Each tool has its own address; the list of tools links to it in the same tab. After the sign-in the tool opens in which the person signed in. | owner, comment 8255948294 |
| 2 | Which settings and which onboarding are shared? | The name, the language, the password and the deletion of the account are shared and available in both tools. The currency and the onboarding belong to Money Tracker only: the diary opens even when the onboarding is not finished. The deletion of the account removes the data of both tools, and the dialog says so. | owner, comment 8255948294 |
| 3 | When does a day count as recorded? | From one entry. The week also shows the total of calories, and today is marked as still in progress. | owner, comment 8255948294 |
| 4 | What happens to past entries when their dish is deleted? | They stay with their name and calories. The dish only leaves the choice. | owner, comment 8255948294 |
| 5 | What is shown for days without a limit? | The total and the mark "no limit", without a judgement. The first limit applies from the day it is set, a new one from today. Food added to a past day is compared with the limit of that day. | owner, comment 8255948294 |
| 6 | What does a person see on the first day? | Today opens at once with a hint. The person records a plain number of calories, or a new dish that is saved to the list on the spot. The limit is offered, not required. | owner, comment 8255948294 |
| 7 | Is a day divided into meals? | No, one list per day. | owner, comment 8255948294 |
| 8 | Does Health and Food get layer packages of its own? | No, there is one set for all tools: T-42 stays in force. | owner, comments 8255892335 and 8255948294 |
| 9 | How is a dish measured? | It has one measure: per portion or per 100 g. Portions take a quantity that may be fractional (0.5), the other measure takes grams. | owner accepted, comment 8255948294 |
| 10 | How exact are calories? | Whole numbers; a fractional result is rounded. | owner accepted, comment 8255948294 |
| 11 | What is one-off food? | A number of calories and an optional name. | owner accepted, comment 8255948294 |
| 12 | What is "within the limit"? | Not more than the limit; exactly the limit is within. Above it, the screen shows by how much. | owner accepted, comment 8255948294 |
| 13 | What is a week, and which days can be recorded? | Monday to Sunday, and it can be paged back. Future days cannot be recorded. | owner accepted, comment 8255948294 |
| 14 | What does a change of a dish change? | New entries only. A corrected entry is calculated with the calories stored in it. | owner accepted, comment 8255948294 |

## Assumptions

No question of the grilling is open. These details follow from the decisions, but the owner was not asked about them one by one:

- **No landing page.** A visitor who opens Health and Food sees the sign-in page. The landing page stays a page of Money Tracker.
- **The name in Ukrainian** is "Здоров'я та харчування".
- **The theme is chosen per tool.** The browser keeps it per address, as today, so a dark Money Tracker does not make Health and Food dark. The language follows the person.
- **Today** follows the time zone that the API is configured with (T-157), as recurring transactions do. An entry goes to the day that the screen shows, also when midnight has passed since it opened.
- **The first day that can be recorded** is 1 January 2000, as for transactions (T-119).
- **Bounds.** Calories of a dish and of one-off food: 0 to 10000. The limit: 1 to 10000. Portions: more than 0 and at most 100, with at most two decimals. Grams: 1 to 10000, whole. A name: 1 to 100 characters.
- **Rounding.** Half a calorie is rounded up.
- **Dishes with the same name** are allowed. The choice shows the calories next to the name.
- **The measure of a dish** can be changed like its calories; its past entries keep theirs.
- **The order of the choice.** Dishes with an entry dated today or in the 30 days before it come first, the most often recorded at the top; when equal, the latest one first. The other dishes follow by name.
- **What can be corrected in an entry:** the quantity of a dish entry; the calories and the name of one-off food. To change the dish or the day, the person deletes the entry and records it again.
- **The limit** is set on the screen of today. It can be changed any time, but not removed.
- **Today in the week** never says "within the limit", because the day is not over. It does say "over the limit" once that is so.

## How it works

**The tool.** Health and Food is a web app at its own address, next to Money Tracker. The list of tools in either one opens the other in the same tab and in the same language, without a second sign-in. A sign-out in one ends the session for both. Its pages are "Diary", "Week", "Dishes" and "Settings".

**The first day.** The diary opens on today, with a hint and no steps before it. The person types a number of calories, or a new dish with the quantity eaten, which is saved to the list of dishes at the same time.

**An evening.** The person picks a dish, types the quantity and saves; the form is empty again and ready for the next one. The dishes they record most are at the top. After each entry the screen shows the new total and what is left of the limit, or by how much it is exceeded.

**A past day.** The person goes to an earlier day and adds, corrects or deletes entries there. The day is compared with the limit that was in force on it.

**The week.** Seven days from Monday to Sunday. Each shows its total and its state: not recorded, within the limit, over the limit, or no limit. Today is marked as in progress; days to come are empty. A press on a day opens it in the diary.

**What an entry remembers.** The name, the measure and the calories of the dish at the moment of recording. A later change or the deletion of the dish leaves it as it is.

**Existing data.** Nothing changes in the data and the screens of Money Tracker, except that its list of tools has a second entry and that its dialog for deleting the account names both tools.

## Architecture impact

Small, because the architecture was made for this moment. T-42 (one set of layer packages for all tools) was to be reopened when the first slice of a second tool is planned. The owner looked at it again for this concept and keeps it. This pull request records that in §1 of `docs/architecture/target-architecture.md`.

The rest of that document describes the code as it is, so the stories change it: story 01 the second app and how a tool knows the address of another, and every story that adds a slice, a screen or a capability its rows in §4 and §15. Story 01 also adds the result about T-42 to `docs/modernization/decisions.md`. No layer, adapter or vendor is added. The API gets new modules in its existing structure.

## Stories

Story 01 is the first piece of work that the concept names. Risky paths, whose pull requests wait for the owner: the migrations in 03, 05 and 08, and every change of the API contract (`openapi.json`) in 03, 05, 07, 08 and 09.

| Story | Result | Depends on |
|---|---|---|
| `01-empty-app-in-tools-list` | A signed-in person opens the empty tool from the list of tools | none |
| `02-shared-settings` | The settings without the currency work in Health and Food | 01 |
| `03-dishes-api` | The API stores the dishes of a person | none |
| `04-dishes-screen` | A person keeps their list of dishes on a page | 01, 03 |
| `05-diary-entries-api` | The API stores what was eaten and adds up a day | 03 |
| `06-day-screen` | A person records calories for today or a past day and corrects them | 01, 05 |
| `07-record-dishes` | A person records several dishes in a row | 04, 06 |
| `08-daily-limit` | A person sets a daily limit and sees what is left | 06 |
| `09-week` | A person sees which days of a week stayed within the limit | 08 |
