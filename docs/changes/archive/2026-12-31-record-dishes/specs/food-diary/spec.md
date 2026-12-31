## ADDED Requirements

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
