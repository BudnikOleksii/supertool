# The API stores what a person ate and adds up the day

Depends on: 03-dishes-api

## What

A signed-in person can record through the API what they ate on a day: a quantity of one of their dishes, or one-off food as a plain number of calories. The API answers with the entries of a day and their total. An entry remembers the name and the calories that the dish had when it was recorded, so a later change of the dish never changes a past day. This story has no screen.

## Behaviour

1. `POST /api/v1/diary-entries` with a date, a dish and a quantity stores an entry and answers 201 with it: the name, the measure, the calories per measure, the quantity and the calculated calories.
2. The calories of a dish per portion are its calories times the portions; of a dish per 100 g its calories times the grams, divided by 100. The result is a whole number, and half a calorie is rounded up: 0.5 portions of 125 kcal are 63 kcal, 150 g at 85 kcal per 100 g are 128 kcal.
3. `POST /api/v1/diary-entries` with a date and a number of calories, and a name when wanted, stores one-off food. It does not create a dish.
4. `GET /api/v1/diary-days/:date` answers with the date, whether it is today, its entries in the order in which they were recorded, and the total of their calories. A day without entries has an empty list and the total 0. `GET /api/v1/diary-days/today` answers in the same way for today.
5. `PATCH /api/v1/diary-entries/:id` changes the quantity of a dish entry, whose calories are then calculated again from the values stored in the entry, not from the dish. For one-off food it changes the calories and the name. A field that does not fit the kind of the entry is refused with 400.
6. `DELETE /api/v1/diary-entries/:id` removes the entry and answers 204.
7. A change of a dish changes no entry. After the deletion of a dish its entries stay, with their name, measure and calories, and can still be corrected and deleted.
8. "Today" is the current day in the time zone that the API is configured with. A date after today, or before 2000-01-01, is refused with 400 and `VALIDATION_ERROR`, in a request to record and in a request for a day.
9. These values are refused in the same way, and nothing is stored: portions that are not more than 0 and at most 100 with at most two decimals; grams that are not a whole number from 1 to 10000; calories of one-off food that are not a whole number from 0 to 10000; a name of more than 100 characters or with U+0000; a request with both a dish and plain calories, or with neither.
10. A dish or an entry that is unknown or belongs to another person is answered with 404. A request without a session is answered with 401. Deleting an account deletes its entries.

## Acceptance criteria

1. Each behaviour has a test, those about stored data against a real database.
2. The calculation has unit tests for both measures, for a result of exactly half a calorie and for portions such as 0.1 and 1.15. It uses no float arithmetic.
3. A test changes a dish and then deletes it, and shows that the entry and the total of the day are the same as before. After the change of the dish, a corrected quantity still uses the old calories.
4. A test shows that "today" differs between two time zones at the same moment.
5. The bounds are constants in `@supertool/config`, and the generated client is up to date.
6. `docs/architecture/target-architecture.md` §15 has a row for the new capability.
7. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- The screen of a day: `06-day-screen`. Recording dishes on it: `07-record-dishes`.
- The daily limit in the answer: `08-daily-limit`. Several days in one answer: `09-week`.
- Moving an entry to another day or to another dish: the person deletes it and records it again.

## Notes

- Capability: `docs/specs/food-diary/spec.md`, a new one. The rule about the deletion of a dish also changes `docs/specs/dishes/spec.md`.
- Risky paths: a migration in `apps/api/src/database/migrations/` and `openapi.json`, so the pull request waits for the owner.
- "Today" exists already: `getDateInTimeZone` in `apps/api/src/modules/recurring-transactions/`, with `APP_TIME_ZONE` (T-157). A module may import only the service or the module file of another one, so the function has to move to `apps/api/src/shared/` to be used here. The clock is read once per request.
- An entry date is a `date` column and a string `YYYY-MM-DD` without a time.
- An entry must not need its dish: the link, when there is one, becomes empty with the deletion.
