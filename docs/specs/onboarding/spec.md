# Onboarding

## Purpose

The first steps of a new account: the user chooses a currency, then starts with the default categories, with an imported file, or with nothing. The import itself, its file rules and its preview are described in [import-export](../import-export/spec.md).

## Requirements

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

### Requirement: The currency comes first

Onboarding SHALL have two steps, the currency and the categories, and SHALL show which one is open. The categories step SHALL open only after a currency is saved. The currency SHALL be one of the supported ones, and the server SHALL check it again.

#### Scenario: No currency is chosen

- GIVEN the currency step
- WHEN the user continues without a currency
- THEN the message "Choose a currency to continue." is shown and nothing is saved

#### Scenario: A currency is chosen

- GIVEN the currency step
- WHEN the user chooses a currency and continues
- THEN it is saved as the default currency of the account
- AND the categories step is shown

#### Scenario: The categories step is opened too early

- GIVEN a new account without a currency
- WHEN the user opens the address of the categories step
- THEN the currency step is shown

#### Scenario: The user comes back to the currency step

- GIVEN an account with a saved currency that has not finished onboarding
- WHEN the user opens onboarding
- THEN the currency step is shown with the saved currency

#### Scenario: The currency cannot be saved

- GIVEN a chosen currency
- WHEN the user continues and the request fails
- THEN a message is shown, and the step stays open with the chosen currency

#### Scenario: The currency is not a supported one

- GIVEN a request with an unknown currency code
- WHEN it reaches the server
- THEN it is rejected and the account does not change

### Requirement: The categories step is optional

The categories step SHALL offer the default categories and the import of a file, and SHALL let the user skip both. The default categories can be added once in this step. After either of them the step SHALL say what was created and offer to continue. An import whose preview is out of date SHALL behave as on the import page: nothing is imported, the step says so and shows a new preview, and the user confirms again ([import-export](../import-export/spec.md)).

#### Scenario: The default categories are added

- GIVEN the categories step
- WHEN the user adds the default categories
- THEN the number of new categories and subcategories is shown
- AND they cannot be added again in this step
- AND the user can continue

#### Scenario: The default categories cannot be added

- GIVEN the categories step
- WHEN the user adds the default categories and the request fails
- THEN a message says why, and the user can try again

#### Scenario: A file is imported

- GIVEN the categories step
- WHEN the user imports a file
- THEN the numbers of transactions, duplicates, categories and subcategories are shown in place of the import
- AND the user can continue, and the list of transactions shows the imported ones

#### Scenario: The default categories are added after the preview

- GIVEN the categories step with the preview of a file, which names a category to create that is also a default one
- WHEN the user adds the default categories and then starts the import
- THEN nothing is imported and the step says so
- AND the new preview no longer names this category
- AND the file is imported when the user starts the import again

#### Scenario: The step is skipped

- GIVEN the categories step
- WHEN the user skips it
- THEN the dashboard is shown and the account has no categories

### Requirement: Onboarding ends on the dashboard

"Continue" and "Skip for now" on the categories step SHALL mark onboarding as finished and open the dashboard.

#### Scenario: Onboarding is finished

- GIVEN the categories step after the default categories were added
- WHEN the user continues
- THEN the dashboard is shown

#### Scenario: Onboarding cannot be finished

- GIVEN the categories step
- WHEN the user continues or skips and the request fails
- THEN a message is shown and the categories step stays open

### Requirement: One action runs at a time in the categories step

Adding the default categories, importing a file (its preview included) and finishing onboarding all change or read the categories of the same account. The system SHALL run only one of them at a time: while a request of one runs, the controls of the others SHALL be disabled, and they SHALL be enabled again when it ends.

#### Scenario: An import runs

- GIVEN the categories step with an import that runs
- WHEN the user looks at the other actions
- THEN the default categories, "Continue" and "Skip for now" are disabled until the import ends

#### Scenario: The default categories are being added

- GIVEN the categories step with a chosen file
- WHEN the user adds the default categories
- THEN the import and "Skip for now" are disabled until the request ends
- AND the button of the import keeps its text

#### Scenario: Onboarding is being finished

- GIVEN the categories step
- WHEN the user skips it
- THEN the default categories and the import are disabled until the request ends

### Requirement: A message goes away with the next try

The message of a failed request to save the currency SHALL go away as soon as the user submits the currency again. The message of a failed request to add the default categories or to finish onboarding SHALL go away as soon as the user starts adding the default categories, checking or importing a file, or finishing onboarding. Both SHALL go away before the new request ends. The message of a failed preview or import of a file SHALL go away with the next preview or import, as on the import page ([import-export](../import-export/spec.md)), and also as soon as the user starts adding the default categories or finishing onboarding; the chosen file and its preview SHALL stay. The message that a preview is out of date SHALL go away in these cases as well. The message of an earlier request SHALL NOT be shown next to the result of an import. When the new request fails as well, its message SHALL be shown. The button that sends a request SHALL be disabled while the request runs.

#### Scenario: The currency is submitted again

- GIVEN the currency step with the message of a failed request
- WHEN the user continues again and the new request still runs
- THEN no message is shown
- AND "Continue" is disabled

#### Scenario: The currency cannot be saved again

- GIVEN the currency step with the message of a failed request
- WHEN the user continues again and the new request fails
- THEN the message of the new failure is shown
- AND "Continue" is enabled

#### Scenario: An action of the categories step is started again

- GIVEN the categories step with the message of a failed request to add the default categories or to finish onboarding
- WHEN the user starts either of these actions and the new request still runs
- THEN no message is shown
- AND the default categories and "Skip for now" are disabled

#### Scenario: A file is imported after a failed request

- GIVEN the categories step with the message of a failed request to add the default categories or to finish onboarding
- WHEN the user starts the preview or the import of a file
- THEN no message of that request is shown
- AND none is shown next to "Import complete"

#### Scenario: An action of the categories step fails again

- GIVEN the categories step with the message of a failed request
- WHEN the user starts the same action again and the new request fails
- THEN the message of the new failure is shown
- AND the action is enabled

#### Scenario: The preview or the import of a file is started again

- GIVEN the categories step with the message of a failed preview or import of a file
- WHEN the user starts the same request again
- THEN no message is shown while the request runs
- AND when it fails as well, only the message of the new failure is shown

#### Scenario: The default categories are added after a failed preview or import

- GIVEN the categories step with the message of a failed preview or import of a file
- WHEN the user adds the default categories and the request still runs
- THEN no message is shown
- AND the chosen file, and its preview when there is one, are still shown

#### Scenario: The default categories are added after an out-of-date preview

- GIVEN the categories step with the message that the data changed after the preview, and the new preview
- WHEN the user adds the default categories and the request still runs
- THEN the message is not shown
- AND the new preview is still shown

#### Scenario: The default categories fail after a failed preview or import

- GIVEN the categories step with the message of a failed preview or import of a file
- WHEN the user adds the default categories and the request fails
- THEN only the message of the new failure is shown

#### Scenario: Onboarding is finished after a failed preview or import

- GIVEN the categories step with the message of a failed preview or import of a file
- WHEN the user skips the step and the request still runs
- THEN no message is shown

### Requirement: The currency field of the currency step opens from the keyboard

ArrowDown, Enter and Space on the closed currency field of the currency step SHALL open its list and highlight the chosen currency, or the first one when none is chosen. A click SHALL open the list without a highlight. The field SHALL say whether its list is open.

#### Scenario: A currency is chosen with the keyboard alone

- GIVEN the currency step without a chosen currency
- WHEN the user presses ArrowDown on the currency field
- THEN the list is open and the first currency is highlighted
- AND the user can find a currency by typing, choose it with ArrowDown and Enter, and continue
