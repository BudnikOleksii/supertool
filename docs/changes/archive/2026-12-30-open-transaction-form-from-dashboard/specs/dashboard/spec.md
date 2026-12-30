## ADDED Requirements

### Requirement: The dashboard opens the form of a new transaction

The header of the dashboard SHALL show the link "Add transaction" ("Додати транзакцію" in Ukrainian), for every range and type, and also while the cards load, when they are empty and when their reads fail. The link SHALL open the form of a new transaction in the current language, without query parameters, so the form does not take over the range or the type of the dashboard. The link SHALL be reachable with the keyboard and SHALL show a visible focus.

On a screen at least 360 pixels wide, at the normal text size, the link SHALL stand in one line with the title: the title at the start, the link at the end. On a narrower screen or with enlarged text the link MAY move below the title; the title and the link SHALL stay whole, and the header SHALL NOT make the page scroll sideways.

#### Scenario: The link does not depend on the cards

- GIVEN a dashboard whose cards are loading, are empty or could not be read, with or without a chosen type
- WHEN the user looks at the header
- THEN it shows the link "Add transaction"

#### Scenario: The user opens the form

- GIVEN the dashboard of December 2024 with the type "Income", in English or in Ukrainian
- WHEN the user activates the link
- THEN the page `/transactions/new` opens in the same language, without query parameters
- AND the form is an expense of today in the default currency of the user

#### Scenario: The user opens the form with the keyboard

- GIVEN the dashboard
- WHEN the user moves the focus to the link with the Tab key and presses Enter
- THEN the focused link has a visible outline
- AND the form of a new transaction opens

#### Scenario: The user cancels the form

- GIVEN the form that was opened from the dashboard of December 2024 with the type "Income"
- WHEN the user chooses "Cancel"
- THEN the list of transactions opens as it does from the menu: on the month of the latest transaction, without a filter

#### Scenario: The user saves the transaction

- GIVEN the form of a new transaction without query parameters
- WHEN the user saves a transaction dated 2024-03-25
- THEN the list of March 2024 opens and shows the transaction

#### Scenario: The header on a phone

- GIVEN a screen 360 pixels wide and the normal text size, in English or in Ukrainian
- WHEN the user opens the dashboard
- THEN the title and the link stand in one line, the title at the start and the link at the end of the header

#### Scenario: The header with little space

- GIVEN a screen 320 pixels wide, or a header with text of twice the normal size, in English or in Ukrainian
- WHEN the user opens the dashboard
- THEN the title and the link lie inside the header and do not overlap
- AND the whole text of each lies inside its own box, also when it takes more than one line
- AND the header has no side overflow
