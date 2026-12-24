# Onboarding

## ADDED Requirements

### Requirement: A message goes away with the next try

The message of a failed request in the currency step or in the categories step SHALL go away as soon as the user submits the currency again, or starts adding the default categories or finishing onboarding again, before the new request ends. When the new request fails as well, its message SHALL be shown. The button that sends a request SHALL be disabled while the request runs.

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

#### Scenario: An action of the categories step fails again

- GIVEN the categories step with the message of a failed request
- WHEN the user starts the same action again and the new request fails
- THEN the message of the new failure is shown
- AND the action is enabled
