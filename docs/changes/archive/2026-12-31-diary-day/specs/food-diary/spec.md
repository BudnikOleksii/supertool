## ADDED Requirements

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

"Previous day", "Next day" and a date field SHALL open another day, and "Today", or a cleared date field, SHALL lead back. The day is `date` in the address, so it stays after a reload; today has no `date`. On today "Next day" SHALL be disabled, and the date field SHALL take no day after today. An address with a day in the future, before 2000-01-01 or that is not a date SHALL open today. Today SHALL come from the API, never from the clock of the browser.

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
