# Find a transaction in all months

Concept: #489

## Problem

A person wants to know when they paid for the car insurance, and does not remember the month. The list of transactions always shows one month, so its search and its filters look only there. The person steps from month to month and reads each result.

This was read in the code and the specs. How often people look for an old payment was not measured.

## Goals

- A person finds a payment of any month with one search or one choice of a category, without a step of the month navigator.
- The person sees on every row when the payment was made.
- After a correction of a found transaction the person is back in the same search.

## Non-goals

- The view by category, the page of one category and the dashboard: they stay on their period. The owner chose the smaller version.
- A search in the names of categories. An imported payment has no note, so a person finds it with the category filter. It can be judged later as its own idea.
- A range of dates of the user's own choice, for example one year.
- A change of the API, of the 50 rows on a page, or of the limit of 10,000 rows of an export.

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| 1 | How does a person turn on "All months"? | With a switch next to the month, and with a button "Search in all months" where the search or the filters found nothing in the month. The button keeps the text and the filters. | owner, comment 8275408015 |
| 2 | What is shown after a save, when the form was opened from "All months"? | "All months" again, with the same search and filters, on the page that holds the saved transaction. This also holds for a new transaction and for a copy. | owner, comment 8275408015 |
| 3 | Which month opens when "All months" is turned off? | The month from before it was turned on. The address of the page keeps it, so it survives a reload. | owner, comment 8275408015 |
| 4 | Does the search also match the name of the category? | No, only the note, as today. | owner, comment 8275408015 |

## Assumptions

These were announced in comment 8268568936. The owner accepted the recommendations of that comment and did not object to these points, but did not answer them one by one:

- Only the list by date changes.
- The list still opens on one month. "All months" lasts until it is turned off or the list is opened again from the menu.
- While "All months" is on, there are no steps of a month or a year. The search, the type, the category and the sorting work and survive the switch, and the list opens on its first page.
- "Clear filters" does not turn "All months" off.
- The export takes what the list shows, so all months. Its limit and the message about it stay.
- A delete, single or bulk, works as today: only rows of the open page can be selected.
- Over all months every row shows its date, also when the list is sorted by amount.
- Transactions dated outside the bounds of the month navigator become visible. They can be deleted; to save an edit, the date has to be corrected.

Nobody was asked about these details:

- The button "Search in all months" stands next to the existing button that clears the search or the filters. An empty month without a search or a filter does not offer it.
- The speed on a long history was not measured.

## How it works

**Turning it on.** Next to the month stands the switch "All months" ("Усі місяці"). With it on, the steps of the month and the year are gone, and the list shows the transactions of every month, 50 on a page, with the same search, filters and sorting. When a search or a filter finds nothing in a month, the button "Search in all months" ("Шукати в усіх місяцях") does the same.

**Reading the list.** Sorted by date, the rows stand under their dates, as today. Sorted by amount, every row shows its own date, because the month no longer answers "when".

**Turning it off.** The month from before opens again, with the same search and filters. The address holds both the mode and the month, so a reload, a link and a change of the language keep them. The menu opens the list on one month, as today.

**Working with what was found.** A delete leaves the person in all months. A save and "Cancel" in the form lead back there too. When the filters hide the saved transaction, the first page is shown, as today. The export holds the rows of all months that the list finds.

**Nothing found.** The texts speak of all months, not of "this month". A search without a match still offers to clear the search, and filters without a match to clear the filters. "All months" stays on.

**Existing data.** Nothing changes: no database and no money is touched. Transactions dated before January 2000 or after December of the next year, which an import can create, can be found and deleted for the first time.

## Architecture impact

None for the structure. The mode is one more parameter of the address, where the architecture document already places filters and the period. No layer, slice, port or dependency is added, and the API already lists and exports without dates. Story `03-return-to-all-months` updates the line of `transaction-form` in the slice table of `docs/architecture/target-architecture.md`, which says that a save leads to the month of the transaction. Story `01-all-months-switch` updates the consequence that T-115 names as known and accepted.

## Stories

| Story | Result | Depends on |
|---|---|---|
| `01-all-months-switch` | A switch next to the month widens the list, its search, its deletes and its export to all months | none |
| `02-date-on-every-row` | Over all months, a list sorted by amount shows the date of every row | `01-all-months-switch` |
| `03-return-to-all-months` | A save and "Cancel" in the form lead back to all months | `01-all-months-switch` |
| `04-search-in-all-months-button` | A search or a filter without a match in the month offers to look in all months | `01-all-months-switch` |
