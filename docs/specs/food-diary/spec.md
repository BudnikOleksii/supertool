# Food diary

## Purpose

A person records what they ate on a day, as a quantity of one of their dishes or as a plain number of calories, and reads the total of the day. The first requirements describe the API, the next six the page, the next two the daily limit, the last three the week.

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

### Requirement: The page of a day

The page "Diary" SHALL show one day: its date, the total of its calories and its entries in the order in which they were recorded. An entry of a dish SHALL show the name, the quantity with its measure and the calories; one-off food its name, or "Food without a name", and its calories. A day without entries SHALL show the total 0 and a hint. The form that records food SHALL be on the page at once. When the day cannot be read, the page SHALL show an error and neither a total nor a form.

#### Scenario: An empty day

- GIVEN a person who recorded nothing today
- WHEN the person opens the diary
- THEN the page shows today, the total 0, the hint and the form

#### Scenario: The day cannot be read

- GIVEN the API does not answer
- WHEN the person opens the diary
- THEN the page says that the day could not be loaded, and shows no empty day

### Requirement: The person goes to another day

"Previous day", "Next day" and a date field SHALL open another day, and "Today", or a cleared date field, SHALL lead back. The day is `date` in the address, so it stays after a reload; these controls open today without a `date`. On today "Next day" SHALL be disabled, and the date field SHALL take no day after today. An address with a day in the future, before 2000-01-01 or that is not a date SHALL open today. Today SHALL come from the API, never from the clock of the browser.

#### Scenario: Yesterday

- GIVEN the diary shows today
- WHEN the person presses "Previous day", records food and reloads the page
- THEN the food is on yesterday, and today is as it was

#### Scenario: A day in the future

- GIVEN a signed-in person
- WHEN the person opens an address with the day 2999-01-01
- THEN the page shows today

### Requirement: The person records one-off food on the page

The person SHALL record a number of calories, with a name when wanted, for the day that the page shows. After it the entry is in the list, the total is larger, the form is empty and the focus is on its first field. While the request runs, its button SHALL be disabled. When it fails, a message SHALL say so and the typed values SHALL stay. A value outside its bounds SHALL be explained at its field, and no request is sent.

#### Scenario: The keyboard alone

- GIVEN the focus is on the field of the calories
- WHEN the person types 80, presses Enter, types 120 and presses Enter
- THEN the day has two entries and the total 200

#### Scenario: Midnight has passed

- GIVEN the page shows today and was opened before midnight
- WHEN the person records food after midnight
- THEN the entry is on the day that the page showed
- AND the page still shows that day

### Requirement: The person records a dish on the page

The form SHALL offer three ways: "Dish", "New dish" and "Calories". It SHALL open with "Dish" when the person has a dish, otherwise with "Calories" and without "Dish". After a save it SHALL stay with the way that was used; after a new dish it SHALL show "Dish".

The dish field SHALL hold every dish of the person, the ones they record most first, each with its calories and measure, and find them by name. The quantity SHALL follow the dish: "Portions" with 1, or "Grams" without a value. As soon as the quantity is valid, the form SHALL show the calories that the entry will have. After a save the form SHALL have no dish and no quantity, and the focus SHALL be on the dish field. A failure, a wrong value and a second click SHALL be handled as for one-off food.

#### Scenario: Three dishes with the keyboard alone

- GIVEN a person with the dishes "Soup" and "Salad" and the focus on the dish field
- WHEN the person chooses a dish, types its quantity and presses Enter, three times
- THEN the day has three more entries and the right total

#### Scenario: The dish was deleted in the meantime

- GIVEN a chosen dish that was deleted in another tab
- WHEN the person records it
- THEN a message says that the dish no longer exists, and nothing is recorded
- AND the dish field no longer offers it

### Requirement: The person adds a dish while recording

"New dish" SHALL take the name, the measure, the calories and the quantity eaten, with the bounds of the page "Dishes". One save SHALL store the dish and record it for the day that the page shows.

#### Scenario: The first dish

- GIVEN a person without dishes
- WHEN the person records the new dish "Rice" with 85 kcal per 100 g and 150 g
- THEN the day has "Rice" with 128 kcal
- AND "Rice" is on the page "Dishes"

#### Scenario: Only the dish was stored

- GIVEN the API stores the dish but not the entry
- WHEN the person records a new dish
- THEN a message says so, and the form shows the new dish chosen with the typed quantity
- AND the next save records the entry without a second dish

### Requirement: The person corrects and deletes an entry on the page

"Edit" SHALL change the quantity of a dish entry, or the calories and the name of one-off food. Portions can be typed with a point or with a comma. "Delete" SHALL ask for a confirmation first. After both the list and the total show the new values, and the page stays on its day.

#### Scenario: A correction with a comma

- GIVEN an entry of 1.5 portions
- WHEN the person changes it to "2,25"
- THEN the API gets the quantity 2.25

#### Scenario: The entry is already gone

- GIVEN an entry that was deleted in another tab
- WHEN the person corrects or deletes it
- THEN the dialog says that the entry no longer exists

### Requirement: The day is compared with a daily limit

A person MAY set a daily limit, a whole number of calories from 1 to 10000. It SHALL be in force from the day on which it is set, in the time zone of the API, until the day before the next one. Setting it again on the same day SHALL replace it. `PUT /api/v1/daily-limit` stores it and answers with it and its first day; an invalid value is refused with 400 and `VALIDATION_ERROR`. `GET /api/v1/diary-days/:date` SHALL answer with the limit in force on that day in `dailyLimit`, `null` before the first one. Deleting the account deletes its limits.

A day with a limit SHALL show the total, the limit and what is left, or by how much the total is over the limit, in words and not by colour alone. A total equal to the limit is within it. A past day without a limit SHALL show "No limit". The tool SHALL NOT suggest a number or judge.

#### Scenario: A change leaves the past alone

- GIVEN a person who set 2000 on 29 December and nothing before
- WHEN the person sets 1800 on 31 December
- THEN 28 December has no limit, 29 and 30 December have 2000, and 31 December and the days after it have 1800

#### Scenario: Food is added to a past day

- GIVEN a past day with the limit 2000, and the limit 1800 today
- WHEN the person records food on the past day
- THEN that day is compared with 2000

#### Scenario: Exactly the limit

- GIVEN the limit 500 and a total of 500
- WHEN the person opens the day
- THEN it shows "0 left"

### Requirement: The person sets the limit on the page of today

Today SHALL offer "Set a daily limit" or, with a limit, "Change the daily limit". A past day SHALL offer neither. The page SHALL show a saved limit at once. A value outside its bounds SHALL be explained at its field, and no request is sent. When the save fails, a message SHALL say so, the typed value SHALL stay and the old limit SHALL stay in force. Recording SHALL work without a limit.

#### Scenario: Midnight has passed

- GIVEN the page shows today and was opened before midnight
- WHEN the person sets a limit after midnight
- THEN the limit starts on the new day, and the page opens that day

### Requirement: The API reads a week

`GET /api/v1/diary-weeks/current` and `GET /api/v1/diary-weeks/:date` SHALL answer with the seven days from Monday to Sunday of the current week or of the week that holds the date, and with the date of today in the time zone of the API. Each day has its date, the number of its entries, its total and the limit in force on it, and says whether it is today and whether it is open. A day after today or before 1 January 2000 is not open. The total and the limit SHALL be the same as those of the day itself. A week that starts after today, one that ends before 1 January 2000 and a value that is not a date are refused with 400 and `VALIDATION_ERROR`.

#### Scenario: The limit changes in the middle of the week

- GIVEN the limit 2000 from Wednesday and the limit 1800 from Friday
- WHEN the person reads the week
- THEN Monday and Tuesday have no limit, Wednesday and Thursday have 2000, and the days from Friday have 1800

### Requirement: The page "Week" shows seven days at a glance

"Week" in the sidebar SHALL open the current week with the dates of its Monday and its Sunday. Every open day SHALL show its weekday, its date and, when it has entries, its total. The state is in words, not in colour alone:

- a past day without entries is "Not recorded"
- a past day with entries is "Within the limit" when its total is not more than its limit, "Over the limit by N kcal" when it is more, and "No limit" when none was in force
- today is "In progress" with its total, also without entries; it is never "Within the limit", and once its total is higher than the limit it is "Over the limit by N kcal" too

A day that is not open SHALL have neither a total nor a state and SHALL NOT lead anywhere. An open day SHALL lead to its page in the diary by its date, today too, so a page left open over midnight still leads to the day that it names. After a change there the week SHALL show the new total and state. When the week cannot be read, the page SHALL show an error and no days.

#### Scenario: The person fills in a day

- GIVEN the week with a day that is not recorded
- WHEN the person opens the day, records food and goes back
- THEN the week shows the total and the state of that day

### Requirement: The person moves between weeks

"Previous week" and "Next week" SHALL lead to another week, which is in the address. "This week" SHALL lead back to the current one. In the current week "Next week" and "This week" SHALL be disabled, and in the week that holds 1 January 2000 "Previous week". An address with a week that the API refuses SHALL open the current week.

#### Scenario: A wrong address

- GIVEN an address with a week in the future
- WHEN the person opens it
- THEN the current week is shown
