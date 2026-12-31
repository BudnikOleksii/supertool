## ADDED Requirements

### Requirement: A person reads the dishes they record most first

With `sortBy=mostRecorded` the system SHALL answer `GET /api/v1/dishes` with the dishes in the order of their use: first the dishes with diary entries dated today or in the 30 days before it, the one with the most entries at the top and, when equal, the one with the latest entry; then all others by name. Today is the date in the time zone of the API. The search and the pages SHALL work as in the order by name, which stays the default. An unknown order SHALL be refused with 400.

#### Scenario: The edge of the 30 days

- GIVEN a dish with one entry of 30 days ago, and a dish with two entries of 31 days ago
- WHEN the person reads the dishes in the order of their use
- THEN the first dish is at the top
- AND the second one is among the others, by name
