## ADDED Requirements

### Requirement: A save of the profile without an answer can be tried again

When the save of the profile gets no answer, for example because the connection is lost, the page SHALL stay, and the form SHALL keep the typed values, show the general error message and enable its button again.

#### Scenario: The connection is lost while the profile is saved

- GIVEN the profile form with a changed first and last name, and a lost connection
- WHEN the user saves
- THEN the form shows "Something went wrong. Please try again." and keeps the typed names
- AND it does not show "Your profile has been updated."
- AND the "Save changes" button is enabled

#### Scenario: The connection is back

- GIVEN the profile form with the message of a save without an answer
- WHEN the connection is back and the user saves again
- THEN the form shows "Your profile has been updated."
