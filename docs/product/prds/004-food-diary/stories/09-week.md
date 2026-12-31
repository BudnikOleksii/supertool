# A person sees which days of a week are recorded and within the limit

Depends on: 08-daily-limit

## What

Health and Food gets the page "Week". Once a week the person looks at seven days at a glance: which are recorded, how many calories each one has, and which stayed within the limit. From there they open a day to fill it in.

## Behaviour

1. "Week" in the sidebar opens the current week, from Monday to Sunday in both languages, with the dates of its first and last day.
2. Every day up to today shows its weekday, its date, its total of calories when it has entries, and one state from behaviours 3 to 5.
3. A past day without entries is "Not recorded". A past day with at least one entry is "Within the limit" when its total is not more than the limit of that day, "Over the limit" with the exceeded amount when it is more, and "No limit" when none was in force on it.
4. Today is marked "In progress" and shows its total. It never says "Within the limit". Once the total is higher than the limit, it also says "Over the limit" with the amount.
5. The days after today are shown without a total and without a state, and cannot be opened.
6. "Previous week" and "Next week" lead to another week. The week is in the address, so it stays after a reload. In the current week "Next week" is disabled. In another week "This week" leads back. "Previous week" is disabled in the week that holds 1 January 2000.
7. The days of a week before 1 January 2000 are shown as the days after today are: without a total and a state, and they cannot be opened.
8. An address with a week in the future, before 1 January 2000 or that is not a date opens the current week.
9. When the person chooses a day, the diary opens on it. After a change there, the week shows the new total and state.
10. When the week cannot be read, the page shows an error, not seven days that are not recorded.

## Acceptance criteria

1. Each behaviour has a test. The states are tested with a total just below, exactly at and just above the limit, and with a limit that changes in the middle of the week.
2. The week is one request to the API, not seven, and the API decides what "today" is.
3. A test covers a week that goes over the end of a year, and today on a Monday and on a Sunday.
4. An e2e test sets a limit, records food for today, opens the week, opens a day from it, and sees the change after going back.
5. The state of a day does not depend on colour alone, and a screen reader reads the weekday, the total and the state together.
6. Every text exists in English and in Ukrainian.
7. New components have their stories in Storybook, and the page was looked at in both themes, on a wide and on a narrow screen.
8. `docs/architecture/target-architecture.md` §4 and §15 name the new slice and the screen, and the generated client is up to date.
9. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- Averages, charts, a month, and a count of good days: not planned in the first version.
- A button that says that a day is complete: a day counts as recorded from its first entry.

## Notes

- Capability: `docs/specs/food-diary/spec.md`.
- Risky path: `openapi.json`, because the API gets a read for several days, so the pull request waits for the owner. No migration is needed.
- The total and the limit of a day must come from the same code as in `GET /api/v1/diary-days/:date`, so that both pages never differ.
- A past day with only a part of its food looks like "Within the limit". This is known and accepted by the owner; the total next to the state is there to make it visible.
