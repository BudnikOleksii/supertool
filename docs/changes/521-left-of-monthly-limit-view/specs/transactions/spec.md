# Transactions

## ADDED Requirements

### Requirement: The view by category says what is left of a monthly limit

When the view by category shows the current month, the row of a main expense category with a monthly limit in the default currency SHALL say in words how much is left of the limit, or by how much the total of the row exceeds it, and SHALL name the limit. A total equal to the limit SHALL NOT count as exceeded. When the limit has another currency than the default one, the row SHALL say in which currency the limit is set and SHALL compare nothing. In every other month, and for income, subcategories and categories without a limit, the view SHALL say nothing about a limit. The text SHALL be available to a screen reader together with the name of the category. After a change of a limit, a transaction or the default currency the view SHALL show the new result when it is opened next, without a reload.

#### Scenario: Something is left

- GIVEN a main expense category with a limit of 5,000.00 UAH, the default currency UAH and expenses of 3,800.00 UAH in the current month
- WHEN the user opens the view by category of this month
- THEN the row says "UAH 1,200.00 left of UAH 5,000.00"

#### Scenario: The limit is exceeded

- GIVEN the same category with expenses of 5,300.00 UAH in the current month
- WHEN the user opens the view by category of this month
- THEN the row says "UAH 300.00 over the limit of UAH 5,000.00"

#### Scenario: The limit has another currency

- GIVEN a category with a limit in UAH and the default currency USD
- WHEN the user opens the view by category of the current month
- THEN the row says "Limit set in UAH" and compares nothing
- AND after the user has returned to UAH as the default currency, the comparison is back

#### Scenario: Another month

- GIVEN a category with a limit
- WHEN the user goes from the current month to the previous one
- THEN the row says nothing about a limit

#### Scenario: Rows without a limit

- GIVEN an income category, a subcategory and a main expense category without a limit
- WHEN the user opens the view by category of the current month
- THEN none of their rows says anything about a limit

#### Scenario: A change is shown without a reload

- GIVEN the view by category of the current month was opened
- WHEN the user changes the limit, a transaction of the category or the default currency and opens the view again from the menu
- THEN the row shows the new result

#### Scenario: A screen reader

- GIVEN a category with subcategories and a limit
- WHEN a screen reader reads the button that opens the category in the current month
- THEN it reads the name of the category and the text about the limit

#### Scenario: The largest amounts on a narrow phone

- GIVEN a screen 360 pixels wide, a category with the total 1,999,999,999,999.98 UAH and the limit 999,999,999,999.99 UAH, and other categories with and without a limit
- WHEN the user opens the view by category of the current month in English or in Ukrainian
- THEN each text about a limit lies inside its row and does not cover the link to the transactions
- AND the page does not scroll sideways
- AND the totals of the top-level categories end on the same vertical line

### Requirement: The API compares the totals by category with the monthly limits of the current month

The answer with the totals by category SHALL hold for every category either `null` or its monthly limit: the amount, the currency, and the amount that is left or over. All amounts SHALL be exact strings. The limit SHALL be in the answer only when the requested range is the whole current month in the time zone of the API; otherwise, and for a category without a limit, the answer SHALL hold `null`. The API SHALL compare the limit with the total of the same answer: the transactions of the category and its subcategories in the default currency, also those dated later in the month. Expenses in other currencies and recurring transactions that are not created yet SHALL NOT count. A limit in another currency than the default one SHALL have no comparison. An answer that was calculated before the turn of a month SHALL NOT be used after it when it would show a comparison for the month that has ended or none for the month that has begun.

#### Scenario: The total is exactly the limit

- GIVEN a category with a limit of 0.30 and expenses of 0.10 and 0.20 in the current month
- WHEN a client reads the totals by category of this month
- THEN the category has `0.00` left and is not over the limit

#### Scenario: A month without a transaction

- GIVEN a category with a limit of 5000.00 and no transaction in the current month
- WHEN a client reads the totals by category of this month
- THEN the category has `5000.00` left

#### Scenario: The largest limit is exceeded

- GIVEN a category with the limit 999999999999.99 and the total 1999999999999.98 in the current month
- WHEN a client reads the totals by category of this month
- THEN the category is `999999999999.99` over the limit

#### Scenario: What counts

- GIVEN a category with a limit, an expense in the default currency in a subcategory, another one dated on the last day of the month, an expense in another currency, and a recurring transaction with a next date later in the month
- WHEN a client reads the totals by category of the current month
- THEN the limit is compared with the sum of the first two

#### Scenario: A limit in another currency

- GIVEN a category with a limit in UAH and a user with the default currency USD
- WHEN a client reads the totals by category of the current month
- THEN the category has the amount and the currency of its limit, and no comparison

#### Scenario: Another range

- GIVEN a category with a limit
- WHEN a client reads the totals by category of a past month, of a future month, of a part of the current month, or of a range longer than it
- THEN the category has `null` for the limit

#### Scenario: The month follows the time zone of the API

- GIVEN an API with the time zone Europe/Kyiv at 22:30 UTC on 31 January
- WHEN a client reads the totals by category of January and of February
- THEN only February has the limit and the comparison

#### Scenario: A change before the next read

- GIVEN a client that has read the totals by category of the current month
- WHEN a limit, a transaction or the default currency is changed and the totals are read again
- THEN the answer holds the new result

#### Scenario: A new month begins

- GIVEN a client that has read the totals by category of the current and of the next month one minute before the next month begins
- WHEN it reads both again one minute after the turn of the month
- THEN the month that has ended has `null` for the limit
- AND the month that has begun has the limit and the comparison
