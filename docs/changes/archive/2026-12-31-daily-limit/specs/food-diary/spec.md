## ADDED Requirements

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
