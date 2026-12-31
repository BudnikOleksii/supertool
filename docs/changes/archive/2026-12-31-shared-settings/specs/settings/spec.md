## MODIFIED Requirements

### Requirement: The profile form shows and saves the settings of the user

The settings page SHALL show the first name, the last name, the language and the default currency of the signed-in user in a form, and SHALL save them together. The default currency belongs to Money Tracker: the settings page of Health and Food SHALL NOT show or mention it, and its save SHALL NOT send it. After a save the form SHALL say so, and the rest of the platform SHALL show the new name. When the save fails, the form SHALL show a message and keep the typed values. The message of the last request, the success as well as the error, SHALL go away as soon as the user submits the form again, before the new request ends, also when that submit breaks a rule of a field and sends no request. When the new request fails as well, its message SHALL be shown, also when it is the same one.

#### Scenario: The names are changed

- GIVEN a signed-in user on the settings page
- WHEN the user changes the first and the last name and saves
- THEN the form shows "Your profile has been updated."
- AND the header shows the new name

#### Scenario: The names are changed in Health and Food

- GIVEN a signed-in user with or without a default currency, on the settings page of Health and Food
- WHEN the user changes the first name and saves
- THEN the request contains no currency, and the stored one does not change
- AND Money Tracker shows the new name on the next page that opens

#### Scenario: The onboarding is not finished

- GIVEN a user who has not finished the onboarding of Money Tracker
- WHEN the user opens the settings page of Health and Food and saves
- THEN the page is shown and the profile is saved
- AND Money Tracker still leads the user to the onboarding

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

### Requirement: The account is deleted after the user types the email

The settings page of each tool SHALL offer to delete the account in a dialog that asks for the email of the account. The page and the dialog SHALL say that this deletes the account and all data of Money Tracker and of Health and Food, and that it cannot be undone. The delete SHALL start only when the typed value is that email, with the button or with the Enter key, and SHALL be sent once: it can be sent again only after it failed. After it the user is on the sign-in page and cannot sign in with the old credentials. While the delete runs, Escape and a click outside SHALL NOT close the dialog. When the delete fails, the dialog SHALL stay open with a message, and the user can try again.

#### Scenario: Another email is typed

- GIVEN the open delete dialog
- WHEN the user types another email
- THEN "Email address does not match." is shown and the button is disabled

#### Scenario: The account is deleted

- GIVEN the open delete dialog
- WHEN the user types the email of the account and confirms
- THEN the user is on the sign-in page
- AND signing in with the old credentials fails

#### Scenario: The account is deleted in Health and Food

- GIVEN a signed-in user who confirmed the delete in Health and Food
- WHEN the account is deleted
- THEN the sign-in page of Health and Food is shown
- AND Money Tracker shows its sign-in page and refuses the old credentials

#### Scenario: Enter is pressed twice

- GIVEN the open delete dialog with the email of the account
- WHEN the user presses Enter again before the sign-in page replaces the form
- THEN one request is sent

#### Scenario: The user tries to close the dialog during the delete

- GIVEN a confirmed delete whose answer is not there yet
- WHEN the user presses Escape or clicks outside the dialog
- THEN the dialog stays open
- AND when the delete fails after that, the dialog shows the message

#### Scenario: The delete fails

- GIVEN a confirmed delete
- WHEN the request fails
- THEN the dialog stays open with a message
- AND the next confirmation sends the delete again
