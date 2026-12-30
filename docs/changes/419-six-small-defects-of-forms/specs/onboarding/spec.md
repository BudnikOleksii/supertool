# Delta: onboarding

## MODIFIED Requirements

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
