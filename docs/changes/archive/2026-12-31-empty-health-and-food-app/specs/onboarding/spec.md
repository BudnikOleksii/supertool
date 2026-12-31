## MODIFIED Requirements

### Requirement: A new account goes through onboarding once

Onboarding belongs to Money Tracker. Money Tracker SHALL lead a signed-in user who has not finished onboarding to it from every page that needs a finished account; Health and Food SHALL NOT ask for it. A user who has finished it SHALL be led from onboarding to the dashboard.

#### Scenario: A page is opened before onboarding is finished

- GIVEN a new account
- WHEN the user opens the dashboard
- THEN onboarding is shown

#### Scenario: The user comes from Health and Food

- GIVEN a new account that was created in Health and Food
- WHEN the user opens Money Tracker
- THEN onboarding is shown

#### Scenario: The user signs in again before onboarding is finished

- GIVEN a new account whose user signed out during onboarding
- WHEN the user signs in
- THEN onboarding is shown

#### Scenario: Onboarding is opened after it was finished

- GIVEN an account that has finished onboarding
- WHEN the user opens onboarding
- THEN the dashboard is shown
