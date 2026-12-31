# Food diary

## Purpose

A person records what they ate on a day, as a quantity of one of their dishes or as a plain number of calories, and reads the total of the day. This spec describes the API; the diary has no list on the screen yet.

## Requirements

### Requirement: A person records a quantity of a dish

The system SHALL store an entry of the signed-in person on `POST /api/v1/diary-entries` with a date, a dish of that person and a quantity, and answer 201 with it: the name, the measure and the calories per measure that the dish has at that moment, the quantity and the calculated calories. The quantity is portions, more than 0 and at most 100 with at most two decimals, or whole grams from 1 to 10000, as the measure of the dish says.

The calories SHALL be the calories per portion times the portions, or the calories per 100 g times the grams divided by 100, rounded to a whole number, half a calorie up.

#### Scenario: Half a calorie

- GIVEN a dish of 125 kcal per portion and one of 85 kcal per 100 g
- WHEN the person records 0.5 portions of the first and 150 g of the second
- THEN the entries have 63 and 128 calories

### Requirement: A person records one-off food

The system SHALL store an entry on `POST /api/v1/diary-entries` with a date and a whole number of calories from 0 to 10000, with or without a name of at most 100 characters. An empty name means no name. It SHALL NOT create a dish.

#### Scenario: Food without a name

- GIVEN a signed-in person without dishes
- WHEN the person records 80 calories without a name
- THEN the entry has 80 calories, no name and no measure
- AND the list of dishes stays empty

### Requirement: A person reads a day

The system SHALL answer `GET /api/v1/diary-days/:date` with the date, whether it is today, its entries in the order in which they were recorded and the total of their calories, and `GET /api/v1/diary-days/today` in the same way for today. Today is the current day in the time zone of `APP_TIME_ZONE`.

#### Scenario: A day without entries

- GIVEN a person who recorded nothing on 1 January 2000
- WHEN the person reads that day
- THEN the list is empty and the total is 0

#### Scenario: Two time zones

- GIVEN the moment 22:30 UTC on 28 December 2026
- WHEN a person reads today
- THEN the date is 2026-12-29 with the time zone Europe/Kyiv, and 2026-12-28 with America/New_York

### Requirement: A person corrects and deletes an entry

`PATCH /api/v1/diary-entries/:id` SHALL change the quantity of a dish entry and calculate its calories again from the values stored in the entry, or change the calories and the name of one-off food. `DELETE /api/v1/diary-entries/:id` SHALL remove the entry and answer 204.

#### Scenario: A field that does not fit

- GIVEN an entry of a dish and one of one-off food
- WHEN the person sends calories for the first or a quantity for the second
- THEN the response is 400 with `VALIDATION_ERROR` and nothing changes

### Requirement: A dish never changes a recorded day

A change or the deletion of a dish SHALL change neither its entries nor the total of a day. An entry whose dish was deleted SHALL keep its name, measure and calories, and can still be corrected and deleted.

#### Scenario: A changed and deleted dish

- GIVEN 2 portions of "Soup" with 125 kcal per portion
- WHEN the dish gets another name, measure and calories, and is then deleted
- THEN the entry and the total of the day are the same as before
- AND a correction to 3 portions gives 375 calories

### Requirement: The API refuses wrong entries and days

The system SHALL answer 400 with `VALIDATION_ERROR` and store nothing for: a date that does not exist, is before 2000-01-01 or after today, also in a request for a day; a quantity, calories or a name outside their bounds; a request with both a dish and calories, or with neither; a dish without a quantity; a name together with a dish; a quantity without a dish.

#### Scenario: Tomorrow

- GIVEN a signed-in person
- WHEN the person records food for tomorrow or reads tomorrow
- THEN the response is 400 with `VALIDATION_ERROR`

### Requirement: Only the owner reaches an entry

The system SHALL answer 404 for a dish or an entry that is unknown or belongs to another person, and 401 without a session. The deletion of an account SHALL delete its entries.

#### Scenario: The entry of another person

- GIVEN an entry of one person
- WHEN another person changes or deletes it
- THEN the response is 404 and the entry stays as it was
