# Add a transaction from the dashboard

Concept: #407

## Problem

A signed-in user lands on the dashboard, and nothing there adds a transaction. On a phone it takes up to four taps before the first field: open the menu, open "Transactions", choose "By date", press "Add transaction". Everyone who records purchases by hand pays this every time.

## Goals

- A user opens the form of a new transaction from the dashboard with one tap, on a phone and on a desktop.

## Non-goals

- A floating button on every page, and a quick form on the dashboard: the owner chose the smaller version.
- A change of the form: its fields, its start values and where "Cancel" and a save lead stay as they are.
- A return to the dashboard after "Cancel" or a save. It can come later if the detour turns out to be a nuisance.

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| 1 | What is the scope? | One button with text in the header of the dashboard opens the existing form. On a phone it stands in one line with the title. No floating button and no quick form. | owner, comment 8192227284 |
| 2 | Where does "Cancel" lead when the form was opened from the dashboard? | To the list of transactions, as today. | owner, comment 8192227284 |
| 3 | What opens after a save? | The list on the month of the saved transaction, as today. | announced in comment 8192042942, no objection |
| 4 | Which date does the form start with? | Today, whatever period or type the dashboard shows. | announced in comment 8192042942, no objection |

## Assumptions

No question of the grilling is open. One detail follows from decision 1, but the owner was not asked about it:

- "One line with the title" holds for screens from 360 pixels wide at the normal text size. On a narrower screen, or with enlarged text, the button may move below the title, so that nothing is cut off.

## How it works

The header of the dashboard shows the title and, at the other end of the same line, the button "Add transaction". The button is there at once, for every period and type, also when the cards are loading, empty or failed.

A tap opens the form of a new transaction as an ordinary new one: an expense of today in the default currency of the user. The period and the type of the dashboard are not carried over. A user without categories sees the existing hint with the link that creates one.

"Cancel" opens the list of transactions as the menu opens it. A save opens the list on the month of the saved transaction. The browser's "Back" on the form returns to the dashboard as it was.

**Existing data.** Nothing changes: no API, database or money is touched.

## Architecture impact

None. The dashboard screen gets a link to an existing route, built from existing design-system parts. There is no new layer, slice, port or dependency.

## Stories

| Story | Result | Depends on |
|---|---|---|
| `01-add-button-on-dashboard` | A button in the header of the dashboard opens the form of a new transaction | none |
