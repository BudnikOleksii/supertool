## ADDED Requirements

### Requirement: A save of the category form without an answer can be tried again

When the save of a new or of an edited category gets no answer, for example because the connection is lost, the page SHALL stay, and the form SHALL keep the typed values, show the general error message and enable its button again.

#### Scenario: The connection is lost while a category is saved

- GIVEN the form of a new or an edited category with a typed name, and a lost connection
- WHEN the user saves
- THEN the form shows "Something went wrong. Please try again." and keeps the typed name
- AND its button is enabled

#### Scenario: The connection is back

- GIVEN the category form with the message of a save without an answer
- WHEN the connection is back and the user saves again
- THEN the category list is shown with the typed name
