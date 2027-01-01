## MODIFIED Requirements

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
