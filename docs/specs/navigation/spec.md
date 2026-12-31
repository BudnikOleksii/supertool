# Navigation

## Purpose

The frame around every screen: the sidebar with the pages of the tool, the same navigation as a drawer on a narrow screen, the user menu, and the switches of the theme and the language. Which pages need a session, and what a sign-out does, belongs to [auth](../auth/spec.md); how the language is stored belongs to [settings](../settings/spec.md).

## Requirements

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

### Requirement: The landing page has a footer beside its content

The plain frame of the landing page SHALL end with a footer that is a landmark of its own (`contentinfo`), after the main content and not inside it. No other page SHALL show this footer.

#### Scenario: The footer of the landing page

- GIVEN a visitor on the landing page
- WHEN assistive technology lists the landmarks
- THEN the footer is listed beside the main content

#### Scenario: The visitor leaves the landing page

- GIVEN a visitor on the landing page
- WHEN the visitor opens the sign-in page from the footer
- THEN the sign-in page has no footer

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

### Requirement: The sidebar leads to the pages of the tool

The sidebar SHALL show a link for every page and a button for every group of pages. A group SHALL open and close with its button. A page that does not exist yet SHALL be shown as disabled and SHALL NOT be a link.

#### Scenario: A group is opened

- GIVEN the sidebar with the closed group "Transactions"
- WHEN the user presses the group
- THEN its pages are shown below it

#### Scenario: A page that does not exist yet

- GIVEN an open group with a disabled page
- WHEN the user looks at it
- THEN the page is shown as disabled and is not a link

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

### Requirement: The sidebar collapses to icons

On a wide screen the user SHALL be able to collapse the sidebar to a column of icons and to expand it again. Every icon SHALL keep the name of its page for assistive technology.

#### Scenario: The sidebar is collapsed

- GIVEN the expanded sidebar
- WHEN the user presses "Collapse sidebar"
- THEN the links keep their names
- AND the button is now "Expand sidebar"

### Requirement: On a narrow screen the navigation is a drawer

On a narrow screen the navigation SHALL be off screen until the user opens it with the menu button. The open drawer SHALL be a modal dialog: the page behind it does not scroll, and the keyboard focus stays inside it. It SHALL close with Escape, with a press outside it, with the choice of a page, and when the window grows to the desktop width.

#### Scenario: The drawer opens

- GIVEN a page on a narrow screen
- WHEN the user presses "Open menu"
- THEN the navigation is on the screen as a modal dialog
- AND the page behind it does not scroll

#### Scenario: A page is chosen

- GIVEN the open drawer
- WHEN the user chooses "Categories"
- THEN the categories page opens and the drawer is closed

#### Scenario: A page of a group is chosen

- GIVEN the open drawer
- WHEN the user opens "Transactions" and chooses "By category"
- THEN the page of the transactions by category opens

#### Scenario: The drawer is closed without a choice

- GIVEN the open drawer
- WHEN the user presses Escape or the area outside the drawer
- THEN the drawer is closed and the page scrolls again

#### Scenario: The focus moves with the drawer

- GIVEN a user who works with the keyboard
- WHEN the user opens the drawer and closes it with Escape
- THEN the focus goes to the first link of the drawer, and then back to the menu button

#### Scenario: The focus stays in the drawer

- GIVEN the open drawer with the focus on its last control
- WHEN the user presses Tab
- THEN the focus is on the first control, and Shift+Tab leads back

#### Scenario: The window grows

- GIVEN the open drawer
- WHEN the window grows to the desktop width
- THEN the drawer is closed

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

### Requirement: The user chooses the theme

The user menu, and the plain header, SHALL offer the themes "Light", "Dark" and "System". The choice SHALL apply at once and SHALL stay after a reload in the same browser. Without a choice, or with a stored value that is not a theme, the theme SHALL be "System", which follows the setting of the device.

#### Scenario: The theme is changed in the user menu

- GIVEN the light theme
- WHEN the user chooses "Dark" in the user menu
- THEN the page is dark, also after a reload

#### Scenario: The theme is changed in the plain header

- GIVEN a visitor on the landing page
- WHEN the visitor chooses "Dark"
- THEN the page is dark

#### Scenario: No theme was chosen

- GIVEN a browser without a stored theme, on a device with a dark setting
- WHEN a page opens
- THEN the page is dark

#### Scenario: The stored theme is unknown

- GIVEN a browser with a stored value that is not a theme
- WHEN the plain header is shown
- THEN its select shows "System"

#### Scenario: The menu shows the stored theme

- GIVEN a browser with the stored theme "Dark"
- WHEN the user opens the user menu
- THEN "Dark" is the selected theme

### Requirement: The user chooses the language

The user menu, and the plain header, SHALL offer every language of the platform and SHALL open the same address in the chosen one, with its query, so that the month and the filters of a list stay. The choice of a signed-in user SHALL be saved first, also during the onboarding. When it cannot be saved, the page SHALL still open in the chosen language. The choice of a visitor SHALL NOT send a request to save it.

#### Scenario: The language is changed in the user menu

- GIVEN a signed-in user on the dashboard in English
- WHEN the user chooses "Ukrainian" in the user menu
- THEN the dashboard opens under `/uk` in Ukrainian

#### Scenario: The list has a month and filters

- GIVEN a signed-in user on the list of transactions with a chosen month and type
- WHEN the user chooses "Ukrainian" in the user menu
- THEN the list opens under `/uk` with the same month and type

#### Scenario: A visitor changes the language

- GIVEN a visitor on the landing page in English
- WHEN the visitor chooses "Ukrainian"
- THEN the landing page opens under `/uk` in Ukrainian
- AND no request to save the language is sent

#### Scenario: The language is changed during the onboarding

- GIVEN a signed-in user who has not finished the onboarding
- WHEN the user chooses "Ukrainian" and signs in again from a browser without cookies
- THEN the onboarding opens in Ukrainian

#### Scenario: The language cannot be saved

- GIVEN a user whose request to save the language fails
- WHEN the user chooses "Ukrainian"
- THEN the same page opens in Ukrainian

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

### Requirement: A page that fails says so and can be tried again

When a page throws an error while it renders, the frame SHALL stay and the content SHALL be replaced with a message in the language of the page and a button that tries again. The message SHALL NOT show details of the error. The error SHALL be reported.

#### Scenario: A page fails

- GIVEN a page that throws an error while it renders
- WHEN the user opens it
- THEN the frame is shown with the message "This page could not be shown" and the button "Try again"

#### Scenario: The cause is gone

- GIVEN the message of a failed page
- WHEN the cause is gone and the user presses "Try again"
- THEN the page is shown

### Requirement: One font family draws the text of every language

Every page SHALL draw its English and its Ukrainian text with the same font family, Montserrat. This includes the Ukrainian letters і, ї, є and ґ and the sign ₴, in the text of a page and in what the user types. The font files SHALL come from the app itself: a page SHALL NOT request a font from another host.

#### Scenario: The same page in both languages

- GIVEN a visitor on the landing page in English
- WHEN the visitor opens the landing page in Ukrainian
- THEN the text of both pages is drawn with Montserrat
- AND no letter of either page is drawn with a font of the device

#### Scenario: Letters that only Ukrainian has

- GIVEN a visitor on the sign-up page in Ukrainian
- WHEN the visitor types a name with the characters і, ї, є, ґ and ₴
- THEN every character in the field is drawn with Montserrat

#### Scenario: The font files come from the app

- GIVEN a browser that has no stored files of the app
- WHEN a page opens in English or in Ukrainian
- THEN the browser requests at least one font file
- AND every font file is requested from the address of the app

### Requirement: A disabled button keeps its colours

On every screen, in the light and in the dark theme, a disabled button SHALL keep its colours under the pointer and while it is pressed, in every variant of the button. An enabled button SHALL still show its colours of a hover and of a press.

#### Scenario: The pointer is on a disabled button

- GIVEN a disabled button of any variant, in the light or the dark theme
- WHEN the pointer is on it, or presses it
- THEN the colours of its text, background and border are the same as without the pointer

#### Scenario: The pointer is on an enabled button

- GIVEN an enabled button with a filled background, in the light or the dark theme
- WHEN the pointer is on it
- THEN its colours change

### Requirement: The named parts of a screen keep a space of 4 px

The parts named in the scenarios below SHALL keep a space of 4 px.

#### Scenario: The sidebar

- GIVEN a signed-in user
- WHEN the user opens the group "Transactions" in the navigation
- THEN there are 4 px between two entries, between "Transactions" and its first page, and between two pages of the group

#### Scenario: The parts of a dashboard card

- GIVEN a range with transactions
- WHEN the user opens the dashboard
- THEN there are 4 px between the label and the amount of a figure, and between the label and the field of a filter
- AND there are 4 px between the text and the bar of a category, and between the two lines of a recent transaction

#### Scenario: The category list

- GIVEN a main category with two subcategories
- WHEN the user opens the category list and opens the main category
- THEN there are 4 px between the title and the description of the page, between "Edit" and "Delete" of a row, and between the two subcategories

#### Scenario: The view by category

- GIVEN a month in which two subcategories of one category have transactions
- WHEN the user opens the view by category and opens that category
- THEN there are 4 px between the two subcategories

#### Scenario: The transactions of one category

- GIVEN a category with a transaction in the month
- WHEN the user opens the page of the category
- THEN there are 4 px between the lines of the transaction, and between the icon and the text of "Back to categories"

#### Scenario: An imported file has several row errors

- GIVEN a user on the import page
- WHEN the user chooses a file, and its check finds several row errors
- THEN there are 4 px between the name and the size of the file, and between two errors

#### Scenario: An imported file has several groups of similar names

- GIVEN a user on the import page
- WHEN the user chooses a file, and its check finds several groups of similar names
- THEN there are 4 px between two groups

#### Scenario: The result in the onboarding

- GIVEN a user on the categories step of the onboarding
- WHEN the user adds the default categories
- THEN there are 4 px between the lines of the result

#### Scenario: A menu

- GIVEN a menu that opens from a button, such as "Export"
- WHEN the user opens it
- THEN there are 4 px between the border of the menu and its items

#### Scenario: The separators of the user menu

- GIVEN a signed-in user who has finished the onboarding
- WHEN the user opens the user menu
- THEN there are 4 px above and below each separator

#### Scenario: A field with several errors

- GIVEN a form field with two different errors
- WHEN the field shows them
- THEN there are 4 px between the two messages
