## MODIFIED Requirements

### Requirement: A person deletes a dish

The system SHALL remove a dish on `DELETE /api/v1/dishes/:id` and answer 204. The deletion of the account SHALL remove all dishes of the person. The entries of the food diary that were made from the dish SHALL stay as they are (`docs/specs/food-diary/spec.md`).

#### Scenario: One dish is deleted

- GIVEN a person with two dishes
- WHEN the person deletes one of them
- THEN the response is 204, and the list holds only the other one

#### Scenario: The account is deleted

- GIVEN two persons with dishes
- WHEN one of them deletes the account
- THEN the dishes of that person are gone, and those of the other one stay
