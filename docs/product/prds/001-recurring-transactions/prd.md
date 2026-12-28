# Recurring transactions

Concept: #362

## Problem

A person who tracks money enters rent, subscriptions and a salary by hand every time. It is easy to forget one, and the dashboard is then wrong for that period. The navigation already shows an entry "Recurring", but it is disabled and nothing stands behind it.

## Goals

- A user describes a repeating transaction once, and Money Tracker creates each transaction on its date.
- Nothing is missing after the API was off: every date that passed is filled in, exactly once.
- A user sees all recurring transactions with their next date and status, and can change, pause, resume and delete them, one or several at once.

## Non-goals

- A confirmation before a due transaction is created.
- Creating transactions for dates before the recurring transaction was set up.
- Several weekdays in one rule, and moving a date away from a weekend. They can come later.
- A time of day for a transaction, and a time zone per user.
- A mark or a link on a created transaction that leads back to its rule.
- Budgets, the audit log (#247) and Redis (#240).

## Decisions

"Rule" is the short name in this document for a recurring transaction, for example "rent, 15000.00 UAH, monthly on the 5th". "Transaction" is the ordinary record that a rule creates.

| # | Question | Answer | Source |
|---|---|---|---|
| 1 | Is a due transaction created by itself? | Yes, on its date, with no confirmation. It is edited like any other transaction. | owner, comment 8145234284 |
| 2 | What happens to dates that passed while the API was not running? | All missed transactions are created when the API runs again, each with its own date, each date exactly once. | owner, comment 8145234284 |
| 3 | Which intervals and which end? | Daily, weekly, monthly and yearly, with a step "every N", and an optional end date. When a month has no day 29, 30 or 31, its last day is used, and the rule then returns to its own day. | owner, comment 8145234284 |
| 4 | Can a rule start in the past? | Yes, but the start date only sets the rhythm. The first transaction is created on the nearest date from today on. | owner, comment 8145234284 |
| 5 | What happens to dates that fall into a pause? | They are skipped for good. After resume the rule goes on from the nearest date from today on, in the same rhythm. | owner, comment 8145234284 |
| 6 | What does an edit or a delete of a rule change in created transactions? | Nothing. An edit or a delete of a created transaction does not change the rule either, and a deleted one does not come back. | owner, comment 8145234284 |
| 7 | Does a transaction need a time of day (row 4 of DEBT-08, T-67)? | No. The date stays without a time. "Today" follows one time zone from the start-up configuration of the API, by default `Europe/Kyiv`. | owner, comment 8145234284 |
| 8 | What happens to a rule when its category is deleted? | The category is deleted only with a replacement of the same type, and the rule moves to it, as transactions do. | announced in comment 8144940021, no objection |
| 9 | How does a bulk delete of rules work? | With a confirmation, at most 100 rules at a time. | announced in comment 8144940021, no objection |
| 10 | Which statuses does the filter have? | Active, paused and finished. | announced in comment 8144940021, no objection |

## Assumptions

No question of the grilling is open. These details follow from the decisions, but the owner was not asked about them one by one:

- **Today counts.** "From today on" includes today: a rule whose date is today creates that transaction at once, when the rule is saved, resumed or edited.
- **On time** means at most five minutes after the date has begun in the configured time zone, while the API runs.
- **Due dates come first.** When a rule is changed, paused or deleted while a due date is not created yet, that transaction is created first, with the old values. When it cannot be created, the request fails and nothing is changed or deleted.
- **Step and dates.** The step is 1 to 99. The end date itself still counts and is not before the start date. The form accepts a start date in the same bounds as the transaction form. A new rule that has no date left from today on is rejected.
- **Finished and paused.** A rule with no date left is finished, also when it is paused. A finished rule can be changed or deleted, not paused or resumed. A pause that first creates the last due date succeeds, and the rule is then finished. An edit keeps a pause.
- **After a save.** A new rule is shown in the list without a status filter. After an edit the filter stays and the list opens on the page that holds the rule, or on the first page when the filter hides it.
- **Order of the list.** The nearest next date first; rules without a next date come last.

## How it works

A user opens "Recurring" and creates a rule: type, amount, currency, category, note, start date, interval, step and, when wanted, an end date. The list shows each rule with its interval, next date and status.

**Dates.** The dates of a rule are always counted from its start date. A monthly rule from 31 January gives 31 January, 28 February (29 in a leap year), 31 March. A yearly rule from 29 February gives 28 February in other years. A rule every 2 weeks keeps its weeks, also after a pause.

**Creation.** On each date the API creates an ordinary transaction with the values that the rule has then. It is in the lists, the dashboard and the export like any other. When the API was off, it creates every missed date at its next start, but no date before the day on which the rule was stored.

**States.** A rule is active, paused or finished. A paused rule creates nothing and shows no next date. A rule is finished when its end date leaves no date to create.

**Changes.** An edit applies to the dates that are not created yet. The created transactions stay after an edit and after a delete. A date for which the rule has already created a transaction is never created again, also when the user has deleted that transaction or edits the rule on the same day.

**Existing data.** Nothing changes in the transactions and categories that exist today. Deleting an account deletes its rules.

## Architecture impact

None for `docs/architecture/target-architecture.md` in this pull request. The feature adds no layer, port, adapter or vendor to the frontend: it is new slices and screens in the existing layers. That document describes the code as it is, so the story that adds a slice, a screen or the capability `recurring-transactions` adds its rows to §4 and §15. The API gets its first background job, which the document does not cover; story 03 describes it in `apps/api/AGENTS.md`.

## Stories

| Story | Result | Depends on |
|---|---|---|
| `01-create-and-read-rules-api` | The API stores a rule and answers with its next date | none |
| `02-category-delete-moves-rules` | A category that a rule uses is deleted only with a replacement | 01 |
| `03-create-due-transactions` | Due and missed transactions are created, each once | 01 |
| `04-change-and-delete-rules-api` | The API changes a rule and deletes one or several | 03 |
| `05-pause-resume-and-status-api` | The API pauses and resumes a rule and filters by status | 04 |
| `06-recurring-list-screen` | The page "Recurring" shows the rules with a status filter | 05 |
| `07-recurring-form` | A user creates and edits a rule in a form | 02, 06 |
| `08-pause-resume-delete-in-list` | A user pauses, resumes and deletes a rule from its row | 07 |
| `09-bulk-delete-in-list` | A user deletes several rules at once | 08 |
