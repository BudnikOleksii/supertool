## MODIFIED Requirements

### Requirement: The frame depends on whether the user has finished the onboarding

In Money Tracker the system SHALL show the sidebar, the top bar and the user menu to a signed-in user who has finished the onboarding. Health and Food has no onboarding: there the system SHALL show them to every signed-in user. Everybody else SHALL see a plain header with the links of the tools, a select for the theme and a select for the language.

#### Scenario: A user who finished the onboarding

- GIVEN a signed-in user who has finished the onboarding
- WHEN a page opens
- THEN the page shows the sidebar and a user menu with the name of the user

#### Scenario: A user in the onboarding opens Health and Food

- GIVEN a signed-in user who has not finished the onboarding of Money Tracker
- WHEN the user opens Health and Food
- THEN the page shows the sidebar and a user menu with the name of the user

#### Scenario: A visitor

- GIVEN a visitor without a session
- WHEN a public page opens
- THEN the header shows the links of the tools, the theme and the language
- AND there is no sidebar, no menu button and no user menu

### Requirement: The sidebar marks the page that is open

The sidebar SHALL mark one item as the current page: the one whose address is the open page, or the closest one above it. A disabled item SHALL NOT be marked. The group of the marked item SHALL open when the user comes to it, and SHALL stay closed when the user closes it and stays on that page.

#### Scenario: The page is an item

- GIVEN a user with the frame
- WHEN the user opens the dashboard
- THEN "Dashboard" is marked as the current page

#### Scenario: The page is below an item

- GIVEN a user with the frame
- WHEN the user opens the form for a new category, or the form of a transaction
- THEN "Categories", or "By date", is marked, and no other link

#### Scenario: Two items match

- GIVEN the items "By date" at `/transactions` and "By category" at `/transactions/by-category`
- WHEN the user opens the transactions of one category
- THEN "By category" is the marked item

#### Scenario: The user comes to a page of a closed group

- GIVEN the closed group "Transactions"
- WHEN the user opens a page of the group
- THEN the group is open and the page is marked

#### Scenario: The user closes the group of the current page

- GIVEN a page of the open group "Transactions"
- WHEN the user closes the group and stays on the page
- THEN the group stays closed
- AND it opens again when the user goes to another page of the group

#### Scenario: Other groups stay as they are

- GIVEN a group that the user opened
- WHEN the user goes to a page outside it
- THEN the group stays open

### Requirement: The user menu leads to the settings and to the sign-out

The user menu SHALL carry the name of the user and SHALL offer the sign-out and, in a tool that has a settings page, that page. Health and Food has none yet.

#### Scenario: The settings are opened

- GIVEN the open user menu
- WHEN the user chooses "Settings"
- THEN the settings page opens

#### Scenario: A tool without settings

- GIVEN a signed-in user in Health and Food
- WHEN the user opens the user menu
- THEN it offers the theme, the language and the sign-out, and no settings

#### Scenario: The user signs out

- GIVEN the open user menu
- WHEN the user chooses "Sign out"
- THEN the user is signed out and the sign-in page opens

### Requirement: Every page names itself

Every page SHALL set a document title in the language of the page, which no other page has. Every page except the home page SHALL end its title with the name of the tool. Every page SHALL have exactly one heading of level one. No heading SHALL skip a level below the heading before it, whether the page shows data, an empty state or an error. An amount of money SHALL NOT be a heading or a part of one.

#### Scenario: The title of a page

- GIVEN a user on the dashboard in English
- WHEN the page is open
- THEN the document title is "Dashboard — Money Tracker"

#### Scenario: The title of a page of the other tool

- GIVEN a user on the diary in English
- WHEN the page is open
- THEN the document title is "Diary — Health and Food"

#### Scenario: The title in Ukrainian

- GIVEN a user on the dashboard in Ukrainian
- WHEN the page is open
- THEN the document title is in Ukrainian

#### Scenario: The headings are listed

- GIVEN any page
- WHEN assistive technology lists the headings
- THEN exactly one of them has level one
- AND no heading is more than one level below the heading before it

#### Scenario: The cards of the dashboard

- GIVEN a dashboard card with data, without data or with a failed read
- WHEN assistive technology lists the headings
- THEN the title that the card shows has level two

#### Scenario: A list has nothing to show

- GIVEN the list of transactions, the view by category, the page of one category or the page "Recurring", without data or with a failed read
- WHEN assistive technology lists the headings
- THEN the title of the message has level two

#### Scenario: The main categories

- GIVEN a user with categories
- WHEN assistive technology lists the headings of the categories page
- THEN every main category has level two

#### Scenario: The amounts

- GIVEN the dashboard summary and the view by category, both with data
- WHEN assistive technology lists the headings
- THEN no heading contains a total

## ADDED Requirements

### Requirement: The list of tools leads from one tool to the other

Every page SHALL list the tools, Money Tracker and Health and Food, and SHALL mark the one that is open and no other. The link of the open tool SHALL lead to its start. The link of another tool SHALL open the start of that tool in the same tab and in the language of the page. A signed-in user SHALL NOT have to sign in again.

#### Scenario: The user opens the other tool

- GIVEN a signed-in user on a page of Money Tracker
- WHEN the user chooses "Health and Food" in the list of tools
- THEN the diary opens in the same tab, without a second sign-in
- AND "Health and Food" is the marked tool

#### Scenario: The user goes back

- GIVEN a signed-in user on the diary
- WHEN the user chooses "Money Tracker"
- THEN the dashboard opens, or the onboarding when the user has not finished it

#### Scenario: The page is in Ukrainian

- GIVEN a page of one tool in Ukrainian
- WHEN the user chooses the other tool
- THEN the other tool opens in Ukrainian
