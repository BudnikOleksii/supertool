# Navigation

## MODIFIED Requirements

### Requirement: Every page names itself

Every page SHALL set a document title in the language of the page, which no other page has. Every page except the home page SHALL end its title with the name of the tool. Every page SHALL have exactly one heading of level one. No heading SHALL skip a level below the heading before it, whether the page shows data, an empty state or an error. An amount of money SHALL NOT be a heading or a part of one.

#### Scenario: The title of a page

- GIVEN a user on the dashboard in English
- WHEN the page is open
- THEN the document title is "Dashboard — Money Tracker"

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
