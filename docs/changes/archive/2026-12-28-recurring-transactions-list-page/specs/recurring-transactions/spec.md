## ADDED Requirements

### Requirement: The page "Recurring" lists the recurring transactions

The entry "Recurring" of the sidebar SHALL be a link to `/transactions/recurring`, and SHALL be marked as the current page there. The page SHALL show the rules of the user in the order of the API, at most 50 at a time. Each row SHALL show the amount with its currency, the type, the category with its parent, the note, the interval in words and the status. It SHALL show the next date and the end date only when the rule has them. The page SHALL only read.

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

### Requirement: The address of the page "Recurring" holds the status and the page

The page SHALL offer the filter all, active, paused and finished. The chosen status and the number of the page SHALL be in the address, so that a reload and a link show the same list. A change of the filter SHALL open the first page. A status in the address that is unknown SHALL count as all. When the list has more than 50 rules, the user SHALL be able to go to its other pages. A page after the last one SHALL lead to the last page with the same status.

#### Scenario: The list is filtered on the page

- GIVEN a user on the second page of the list
- WHEN the user chooses "Paused"
- THEN only the paused rules are shown, from the first page on, and the address holds the status
- AND a reload shows the same list

#### Scenario: The filter is taken away

- GIVEN a list that is filtered by a status
- WHEN the user chooses all statuses
- THEN all rules are shown and the address holds no status

#### Scenario: The status in the address is unknown

- GIVEN an address with the status `unknown`
- WHEN the user opens it
- THEN the page shows the rules of every status

#### Scenario: The user goes to the next page

- GIVEN a user with more than 50 rules
- WHEN the user goes to the next page
- THEN the rules after the first 50 are shown and the address holds the page

#### Scenario: The page in the address is after the last one

- GIVEN a user whose list has two pages
- WHEN the user opens page 9
- THEN the second page is shown

### Requirement: The page "Recurring" says why it shows no rules

Without a rule and without a filter the page SHALL say what recurring transactions are for. When a filter finds nothing, it SHALL say that no recurring transaction has this status. When the list cannot be read, the page SHALL say so and SHALL NOT show an empty list. An ended session SHALL lead to sign-in.

#### Scenario: The user has no rules

- GIVEN a user without rules
- WHEN the user opens the page
- THEN the page says what recurring transactions are for

#### Scenario: The filter finds nothing

- GIVEN a user without a paused rule
- WHEN the user chooses "Paused"
- THEN the page says that no recurring transaction has this status

#### Scenario: The list cannot be read

- GIVEN a user whose request for the rules fails
- WHEN the page opens
- THEN the page says that the recurring transactions could not be loaded
- AND it does not say that there are none

#### Scenario: The session has ended

- GIVEN a user whose session has ended
- WHEN the rules are read for the page
- THEN the sign-in page opens
