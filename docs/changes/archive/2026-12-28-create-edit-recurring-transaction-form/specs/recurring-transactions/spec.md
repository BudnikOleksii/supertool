## ADDED Requirements

### Requirement: A user describes a new recurring transaction in a form

The page `/transactions/recurring/new` SHALL show a form with the type, the amount, the currency, a category of the chosen type, an optional note, the start date, the interval, the step and an optional end date. It SHALL start as an expense in the default currency of the user, every 1 month from today, without an end date. "Today" is the day of the browser. The form SHALL say that a start date in the past creates no transactions for past dates. A change of the type SHALL clear a category of the other type. A user without a category SHALL see a link to a new category instead of the form.

#### Scenario: The start values

- GIVEN a user with the default currency UAH
- WHEN the user opens the form for a new recurring transaction
- THEN it has the type expense, the currency UAH, the interval month, the step 1, today as the start date and no end date
- AND it says that a start date in the past creates no transactions for past dates

#### Scenario: A rule that starts today

- GIVEN a user with an expense category and without rules
- WHEN the user types an amount, chooses the category and saves
- THEN the page "Recurring" shows the new rule
- AND the list of transactions holds the transaction of today

#### Scenario: The type is changed

- GIVEN a form with a chosen expense category
- WHEN the user changes the type to income
- THEN no category is chosen, and only income categories are offered

#### Scenario: The user has no category

- GIVEN a user without categories
- WHEN the user opens the form for a new recurring transaction
- THEN the page has a link to a new category and no form

### Requirement: A user edits a recurring transaction in a form

The page `/transactions/recurring/<id>/edit` SHALL show the same form with the values of the rule. It SHALL say that a change does not touch the transactions that were already created. For a rule that does not exist the page SHALL say so and SHALL show no form.

#### Scenario: A rule is edited

- GIVEN a rule every month that has created the transaction of today
- WHEN the user opens "Edit", changes the amount and sets the step to 2
- THEN the form had the values of the rule before the change
- AND the page "Recurring" shows the new amount and "every 2 months", and the transaction of today keeps the old amount

#### Scenario: The notes of the edit form

- GIVEN a user with a rule
- WHEN the user opens its edit form
- THEN it says that a start date in the past creates no transactions for past dates, and that a change does not touch the created transactions

#### Scenario: The rule does not exist

- GIVEN a user
- WHEN the user opens the edit page of an unknown rule
- THEN the page says that this recurring transaction does not exist, and offers a way back to the list

### Requirement: The form does not send a value that is not valid

The form SHALL show a message under each field whose value is not valid, and SHALL send nothing: an amount that is not positive or has more than two decimals, a missing currency or category, a step that is not a whole number from 1 to 99, a start date outside 1 January 2000 to 31 December of the next calendar year, an end date before the start date, and a date that is not complete. The messages SHALL appear when the user saves, and from then on follow each change of a value. Leaving a field SHALL neither show nor remove a message, so the button does not move under the pointer and the first click on it counts. The amount SHALL stay a string from the field to the request.

#### Scenario: A value is not valid

- GIVEN a form with one such value and otherwise valid ones
- WHEN the user saves
- THEN the message is under the field of this value, and no request is sent

#### Scenario: Several values are not valid

- GIVEN a form without a category and with an end date before the start date
- WHEN the user saves
- THEN both fields have a message

#### Scenario: The first click after a correction

- GIVEN a form whose only message is the one of the end date
- WHEN the user corrects the end date and clicks the button once, with the focus still in the field
- THEN the rule is saved

#### Scenario: The limits of the form

- GIVEN a form with the step 1 or 99, with a start date on the first or the last allowed day, or with an end date equal to the start date
- WHEN the user saves
- THEN the values are sent, with the amount as a string

#### Scenario: The end date is typed only in part

- GIVEN a form whose end date has a day but no year
- WHEN the user saves
- THEN the end date has a message, and no rule without an end is stored

### Requirement: The form leads back to the place in the list

After a new rule is saved, the page "Recurring" SHALL open without a status filter, on the page that holds the rule. After an edit it SHALL open with the status filter that the list had when the form was opened, on the page that holds the rule now. When this filter hides the rule, or the list cannot be read after the save, the first page with the same filter SHALL open. "Cancel" SHALL lead to the filter and the page that the list had.

#### Scenario: A new rule is not on the first page

- GIVEN a user who opens the form from a filtered list, and whose new rule comes after 50 others
- WHEN the user saves it
- THEN the second page opens without a status filter

#### Scenario: An edit moves the rule to another page

- GIVEN the first page of the active rules
- WHEN the user edits one of them so that 50 active rules come before it
- THEN the second page of the active rules opens

#### Scenario: The filter hides the edited rule

- GIVEN a list that is filtered by "Active"
- WHEN the user edits a rule so that it is finished
- THEN the first page of the active rules opens

#### Scenario: The list cannot be read after the save

- GIVEN a list that is filtered by a status
- WHEN an edit is saved and the read of the list fails
- THEN the first page with the same status opens, and the change is stored

#### Scenario: The form is cancelled

- GIVEN a form that was opened from the second page of the paused rules
- WHEN the user chooses "Cancel"
- THEN the second page of the paused rules opens, and nothing is stored

### Requirement: The form tells why a recurring transaction was not saved

While a save runs, the button of the form SHALL be disabled. When the save fails, the form SHALL keep the typed values and show a message, or a link to sign-in when the session has ended. A new rule without a date from today on SHALL get a message that says so, and a category of the other type SHALL get one of its own. The message SHALL go away as soon as the user submits again.

#### Scenario: The save is running

- GIVEN a filled form
- WHEN the user saves and the answer is not there yet
- THEN the button is disabled

#### Scenario: The save fails

- GIVEN a filled form
- WHEN the save fails
- THEN a message says so, and the form has the typed values

#### Scenario: The new rule has no date left

- GIVEN a form with a start and an end date in the past
- WHEN the user saves
- THEN the message says that the rule has no date from today on

#### Scenario: The category has the other type

- GIVEN a filled form
- WHEN the API refuses the save because the category has the other type
- THEN the message says that the type of the category does not match

#### Scenario: The session has ended before the save

- GIVEN a user whose session has ended while the form was open
- WHEN the user saves
- THEN the form shows a link to sign-in and keeps the typed values

#### Scenario: The user submits again

- GIVEN a form with the message of a failed save
- WHEN the user submits again
- THEN the old message is gone before the answer comes

## MODIFIED Requirements

### Requirement: The page "Recurring" lists the recurring transactions

The entry "Recurring" of the sidebar SHALL be a link to `/transactions/recurring`, and SHALL be marked as the current page there. The page SHALL show the rules of the user in the order of the API, at most 50 at a time. Each row SHALL show the amount with its currency, the type, the category with its parent, the note, the interval in words and the status. It SHALL show the next date and the end date only when the rule has them. The page SHALL offer a button for a new recurring transaction, also when the list is empty, and every row SHALL offer "Edit". The page itself SHALL only read.

#### Scenario: The page is opened from the sidebar

- GIVEN a signed-in user on the dashboard
- WHEN the user opens the group "Transactions" and chooses "Recurring"
- THEN `/transactions/recurring` opens with the rules of the user, the nearest next date first
- AND "Recurring" is the only entry that is marked as the current page

#### Scenario: A rule with all values

- GIVEN an active rule every 2 weeks with a note, an end date and a category that has a parent
- WHEN the user looks at its row
- THEN the row shows the amount with its currency, the type, the parent and the category, the note, "every 2 weeks", the status, the next date and the end date

#### Scenario: A rule without a next date

- GIVEN a paused and a finished rule
- WHEN the user looks at their rows
- THEN each row shows its status and no next date

#### Scenario: The interval in words

- GIVEN rules every 1 month, every 2 weeks, every 5 weeks and every 21 days
- WHEN the user opens the page in English and in Ukrainian
- THEN they are "monthly", "every 2 weeks", "every 5 weeks" and "every 21 days" in English
- AND "щомісяця", "кожні 2 тижні", "кожні 5 тижнів" and "кожен 21 день" in Ukrainian

#### Scenario: The page on a phone

- GIVEN a rule whose note is one long word
- WHEN the user opens the page on a phone
- THEN the page does not scroll sideways and the values of the row stay inside it

#### Scenario: The way to the form

- GIVEN a user on the page "Recurring", with rules of every status or without any
- WHEN the user looks at the page
- THEN it has a button that opens the form for a new recurring transaction
- AND every row has a link "Edit" that opens the form with this rule
