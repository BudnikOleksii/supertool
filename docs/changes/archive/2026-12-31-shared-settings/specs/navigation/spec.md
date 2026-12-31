## MODIFIED Requirements

### Requirement: The user menu leads to the settings and to the sign-out

The user menu SHALL carry the name of the user and SHALL offer the settings page of the open tool and the sign-out.

#### Scenario: The settings are opened

- GIVEN the open user menu
- WHEN the user chooses "Settings"
- THEN the settings page opens

#### Scenario: The user signs out

- GIVEN the open user menu
- WHEN the user chooses "Sign out"
- THEN the user is signed out and the sign-in page opens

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

#### Scenario: Another tab is in another language

- GIVEN a page in English, and a page in Ukrainian that was opened later in another tab
- WHEN the user chooses the other tool on the English page
- THEN the other tool opens in English
