## ADDED Requirements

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

A day that is not open SHALL have neither a total nor a state and SHALL NOT lead anywhere. An open day SHALL lead to its page in the diary, and after a change there the week SHALL show the new total and state. When the week cannot be read, the page SHALL show an error and no days.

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
