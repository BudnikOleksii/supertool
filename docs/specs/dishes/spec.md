# Dishes

## Purpose

A person keeps a list of their own dishes, each with the calories of one portion or of 100 g. The food diary makes its entries from these dishes. The list has no screen yet: this spec describes the API.

## Requirements

### Requirement: A person stores a dish

The system SHALL store a dish of the signed-in person on `POST /api/v1/dishes` and answer 201 with it. A dish has a name of 1 to 100 characters, without the spaces around it, one measure (`portion` or `hundredGrams`) and the calories of that measure, a whole number from 0 to 10000. Two dishes of one person MAY have the same name.

#### Scenario: A dish is stored

- GIVEN a signed-in person
- WHEN the person stores "  Борщ  " with the measure `portion` and 250 calories
- THEN the response is 201 with the name "Борщ", the measure and the calories
- AND the dish can be read by its id

#### Scenario: Two dishes have the same name

- GIVEN a person with the dish "Salad"
- WHEN the person stores another dish "Salad"
- THEN the response is 201, and the list holds both

### Requirement: The API refuses wrong values of a dish

The system SHALL answer 400 with `VALIDATION_ERROR`, name the field and store nothing when a value of a new or a changed dish is not valid: a name that is empty after the spaces around it are removed, is longer than 100 characters or holds U+0000; an unknown measure; calories that are not a whole number from 0 to 10000; or `null` in any field.

#### Scenario: A new dish has a wrong or missing value

- GIVEN a signed-in person without dishes
- WHEN the person stores a dish with one wrong or missing value
- THEN the response is 400 with `VALIDATION_ERROR` and a message about that field
- AND the list of dishes stays empty

#### Scenario: A change has a wrong value

- GIVEN a person with a dish
- WHEN the person changes one field to a wrong value or to `null`
- THEN the response is 400 with `VALIDATION_ERROR`, and the dish stays as it was

### Requirement: A person reads their dishes by name

The system SHALL answer `GET /api/v1/dishes` with one page of the dishes of the person and their total number. The dishes SHALL be sorted by name in the order of the Ukrainian alphabet, Cyrillic before Latin, without a difference between capital and small letters; dishes with the same name SHALL have a fixed order among themselves. An optional search text of at most 200 characters SHALL keep the dishes whose name contains it, also without that difference; the spaces around it do not count, and `%` and `_` are ordinary characters.

#### Scenario: Names in both alphabets

- GIVEN a person with the dishes "Яблуко", "ікра", "Їжа", "Ґуляш", "груша", "дині" and "apple"
- WHEN the person reads the list
- THEN the order is "груша", "Ґуляш", "дині", "ікра", "Їжа", "Яблуко", "apple"

#### Scenario: Dishes with the same name on two pages

- GIVEN a person with three dishes named "salad" in different letter cases and the dish "Soup"
- WHEN the person reads two pages of three dishes
- THEN every dish appears once, "Soup" is the last one, and both pages carry the total 4

#### Scenario: A search

- GIVEN a person with the dishes "Їжачок", "Морозиво 5%" and "Морозиво 50"
- WHEN the person searches for "їЖАЧ", and then for "5%"
- THEN the first answer holds only "Їжачок", and the second only "Морозиво 5%"

#### Scenario: A wrong search text

- GIVEN a signed-in person
- WHEN the search text is longer than 200 characters or holds U+0000
- THEN the response is 400 with `VALIDATION_ERROR`

### Requirement: A person changes a dish

The system SHALL change the name, the measure or the calories of a dish on `PATCH /api/v1/dishes/:id` and answer with the changed dish. A field that is left out SHALL keep its value.

#### Scenario: One field is changed

- GIVEN a person with a dish
- WHEN the person sends only new calories
- THEN the response holds the new calories and the old name and measure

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

### Requirement: Only the owner reaches a dish

The system SHALL answer 404 to a read, a change or a deletion of an unknown dish or of one of another person, and SHALL change nothing. It SHALL answer 401 to every request without a session.

#### Scenario: The dish of another person

- GIVEN a dish of one person
- WHEN another person reads, changes or deletes it
- THEN each response is 404, and the dish stays as it was

#### Scenario: No session

- GIVEN no session
- WHEN any request about dishes is sent
- THEN the response is 401
