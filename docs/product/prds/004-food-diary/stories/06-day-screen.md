# A person records calories for today or a past day and corrects them

Depends on: 01-empty-app-in-tools-list, 05-diary-entries-api

## What

The page "Diary" of Health and Food becomes usable. It opens on today, lists what was eaten, shows the total, and takes one-off food as a plain number of calories. The person can go to an earlier day, and can correct or delete an entry on any day.

## Behaviour

1. "Diary" opens today: its date, the total of calories and the list of its entries in the order in which they were recorded.
2. On a day without entries the page shows the total 0 and a hint that says how to record the first food. The form to record is there at once, with no steps before it.
3. When the person types a number of calories, and a name when wanted, and saves, the entry appears in the list, the total grows, the form is empty and the focus is on its first field. An entry without a name is shown as "Food without a name".
4. An entry of a dish shows the name, the quantity with its measure and the calories, for example "Soup, 1.5 portions, 375 kcal" or "Rice, 150 g, 195 kcal". One-off food shows its name and its calories.
5. "Previous day" and "Next day" and a date field lead to another day. The day is in the address, so it stays after a reload. On today "Next day" is disabled, and the date field takes no later day. On another day "Today" leads back.
6. An address with a day in the future, before 1 January 2000 or that is not a date opens today.
7. "Edit" of an entry lets the person change the quantity of a dish entry, or the calories and the name of one-off food. After the save the list and the total show the new values. The quantity is calculated with the calories stored in the entry, also when the dish has changed or was deleted since.
8. "Delete" of an entry asks for a confirmation. After it the entry is gone and the total is smaller.
9. When a value is not valid, the field says why and no request is sent. The bounds are: calories a whole number from 0 to 10000, a name of at most 100 characters, portions more than 0 and at most 100 with at most two decimals, grams a whole number from 1 to 10000. Portions can be typed with a point or with a comma.
10. When a request fails, a message says so and the typed values stay. While it runs its button is disabled, so a double click records one entry. When the day cannot be read, the page shows an error, not an empty day.
11. An entry goes to the day that the page shows, also when midnight has passed since the page was opened.

## Acceptance criteria

1. Each behaviour has a test. The entries of a dish in behaviours 4 and 7 are tested with prepared data, because the page cannot record a dish yet.
2. An e2e test records two one-off entries, corrects one, deletes the other, and sees the right total after each step.
3. An e2e test records food for yesterday and finds it there, and not on today.
4. Recording works with the keyboard alone: type, Enter, type the next one.
5. "Today" comes from the API, not from the clock of the browser.
6. Every text exists in English and in Ukrainian, with the right plural forms for portions, also for a fraction.
7. New components have their stories in Storybook, and the page was looked at in both themes, on a wide and on a narrow screen.
8. `docs/architecture/target-architecture.md` §4 and §15 name the new slices and the screen.
9. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- Recording a dish: `07-record-dishes`.
- The limit and what is left of it: `08-daily-limit`.
- Meals such as breakfast and lunch: not planned, a day is one list.

## Notes

- Capability: `docs/specs/food-diary/spec.md`.
- No risky path is touched.
- The page replaces the empty "Diary" of story 01, with its sentence that nothing can be recorded.
- The day in the address follows the rule for filters: `searchParams`, changed with `router.replace`, and parsed before the page renders (`packages/app-shell/src/page-loaders/`).
