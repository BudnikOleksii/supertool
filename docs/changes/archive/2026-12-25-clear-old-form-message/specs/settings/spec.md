# Settings

## MODIFIED Requirements

### Requirement: The profile form shows and saves the settings of the user

The settings page SHALL show the first name, the last name, the language and the default currency of the signed-in user in a form, and SHALL save them together. After a save the form SHALL say so, and the rest of the platform SHALL show the new name. When the save fails, the form SHALL show a message and keep the typed values. The message of the last request, the success as well as the error, SHALL go away as soon as the user submits the form again, before the new request ends, also when that submit breaks a rule of a field and sends no request. When the new request fails as well, its message SHALL be shown, also when it is the same one.

#### Scenario: The names are changed

- GIVEN a signed-in user on the settings page
- WHEN the user changes the first and the last name and saves
- THEN the form shows "Your profile has been updated."
- AND the header shows the new name

#### Scenario: The save fails

- GIVEN a signed-in user on the settings page
- WHEN the user saves and the request fails
- THEN the form shows an error message instead of "Your profile has been updated."

#### Scenario: The user saves again

- GIVEN the profile form with the message of a failed save, or with "Your profile has been updated."
- WHEN the user saves again and the new request still runs
- THEN the form shows no message

#### Scenario: The next save breaks a rule of a field

- GIVEN the profile form with the message of a failed save, or with "Your profile has been updated."
- WHEN the user clears the first name and saves
- THEN the old message is gone and the form shows "Enter your first name."
- AND no request is sent

#### Scenario: The next save fails as well

- GIVEN the profile form with the message of a failed save
- WHEN the user saves again and the new request fails, with the same or another reason
- THEN the form shows only the message of the new failure

#### Scenario: The typed names stay after a failed save

- GIVEN the profile form with a changed first and last name
- WHEN the user saves and the request fails
- THEN both fields keep the typed names
