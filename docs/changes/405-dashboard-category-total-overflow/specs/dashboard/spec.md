## ADDED Requirements

### Requirement: The dashboard shows a total that is larger than one amount can be

One transaction holds at most 999,999,999,999.99, and a total has no such limit. For a range whose income, expense or net is above 999,999,999,999.99 in absolute value, every card of the dashboard SHALL show its totals exactly, to the last digit. On every screen width the totals SHALL lie inside their card.

#### Scenario: Totals above the largest amount

- GIVEN a signed-in user with a default currency and two expenses of 999999999999.99 in one month
- WHEN the client reads the summary, the top categories, the breakdown, the trend and the daily spending of this month
- THEN each response status is 200
- AND the expense and the total of the category are the string `1999999999999.98`, and the net is `-1999999999999.98`

#### Scenario: Income and a positive net above the largest amount

- GIVEN a signed-in user with a default currency, with four incomes and two expenses of 999999999999.99 in one month
- WHEN the client reads the summary and the trend of this month
- THEN the income is `3999999999999.96`, the expense `1999999999999.98` and the net of the summary `1999999999999.98`

#### Scenario: Only the total of all categories is above the largest amount

- GIVEN a signed-in user with a default currency and one expense of 999999999999.99 in each of two categories
- WHEN the client reads the top categories and the breakdown
- THEN each category has the total `999999999999.99`
- AND the total expense is `1999999999999.98`

#### Scenario: The user reads the totals

- GIVEN a user whose only transactions are two expenses of 999,999,999,999.99 in one category
- WHEN the user opens the dashboard on a phone, on a tablet or on a desktop
- THEN the summary, the top categories and the breakdown show UAH 1,999,999,999,999.98, inside their card
- AND no card shows an error

#### Scenario: A total with more digits than a floating-point number holds

- GIVEN a total of 99999999999999.99
- WHEN a card or the tooltip of a chart shows it
- THEN the user reads 99,999,999,999,999.99, not a rounded value
