## ADDED Requirements

### Requirement: The view by category shows a total that is larger than one amount can be

One transaction holds at most 999,999,999,999.99, and the total of a category has no such limit. The view by category SHALL show a total above 999,999,999,999.99 exactly, to the last digit. On every screen width the total SHALL lie inside the row of its category and SHALL NOT cover the link to its transactions.

#### Scenario: The total of a category with subcategories

- GIVEN a signed-in user with a default currency and an expense of 999999999999.99 in each of two subcategories of one category
- WHEN the client reads the totals by category of the month
- THEN the response status is 200
- AND the category has the total `1999999999999.98` and each subcategory `999999999999.99`

#### Scenario: The user reads the total

- GIVEN the same transactions
- WHEN the user opens the view by category on a phone or on a desktop
- THEN the category shows UAH 1,999,999,999,999.98
- AND the total ends before the link to the transactions of the category
- AND each subcategory of the open category shows UAH 999,999,999,999.99, inside its row
