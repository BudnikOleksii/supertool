# Dashboard

## Purpose

The analytics of a signed-in user for a chosen period: the summary, the category breakdown, the monthly trend, the daily spending and the top categories. The slice `analytics` implements the screen.

## Requirements

### Requirement: The monthly trend starts on the first day of a month

The system SHALL reject a `GET /api/v1/analytics/trend` request whose `dateFrom` is a valid calendar date but not the first day of its month, with status 400, the code `VALIDATION_ERROR` and a validation message that names `dateFrom`. The system SHALL accept a `dateFrom` on the first day of a month when the request meets the other rules of the window: both values are calendar dates, `dateTo` is not before `dateFrom`, and the window is not longer than the maximum range.

#### Scenario: A dateFrom inside a month is rejected

- GIVEN a signed-in user
- WHEN the user requests the trend with `dateFrom=2040-01-15` and `dateTo=2040-02-29`
- THEN the response status is 400 and its code is `VALIDATION_ERROR`
- AND one of the messages in its details names `dateFrom`

#### Scenario: Every day except the first is rejected

- GIVEN `dateFrom` values on the 2nd, 10th, 11th, 21st and 31st, and on 29 February of a leap year
- WHEN each is validated as the start of a trend window
- THEN each is rejected with an error on `dateFrom`

#### Scenario: A dateFrom on the first day of a month is accepted

- GIVEN a signed-in user with a default currency and an expense of `100.00` on 2040-01-10
- WHEN the user requests the trend with `dateFrom=2040-01-01` and `dateTo=2040-02-29`
- THEN the response status is 200
- AND the trend holds the month `2040-01` with the expense `100.00` and the month `2040-02` with the expense `0.00`

#### Scenario: A value that is not a calendar date is reported only as such

- GIVEN the `dateFrom` values `2024-3-1` (malformed) and `2024-02-30` (impossible)
- WHEN each is validated as the start of a trend window
- THEN each is rejected with an error on `dateFrom`, without the first-day-of-month message

#### Scenario: The order and the maximum range still apply

- GIVEN a window that starts on the first day of a month
- WHEN its `dateTo` is before `dateFrom`, or the window is longer than the maximum range
- THEN the window is rejected with an error on `dateTo` only

### Requirement: The monthly trend counts nothing after dateTo

The system SHALL leave every transaction dated after `dateTo` out of the answer of `GET /api/v1/analytics/trend`, and SHALL count a transaction dated on `dateTo`. The month of `dateTo` SHALL stay in the answer with the amounts up to that day, or with `0.00` when there are none.

#### Scenario: A dateTo inside a month

- GIVEN a signed-in user with a default currency, with the incomes `100.00`, `200.25` and `400.00` and the expenses `10.00`, `20.50` and `40.00` on 2040-02-10, 2040-02-15 and 2040-02-20
- WHEN the user requests the trend with `dateFrom=2040-01-01` and `dateTo=2040-02-15`
- THEN the trend holds the month `2040-01` with the income `0.00` and the expense `0.00`
- AND the month `2040-02` with the income `300.25` and the expense `30.50`

#### Scenario: The last month has only later transactions

- GIVEN a signed-in user with a default currency, whose only transactions are an income and an expense on 2040-02-20
- WHEN the user requests the trend with `dateFrom=2040-01-01` and `dateTo=2040-02-15`
- THEN the trend holds the months `2040-01` and `2040-02`, each with the income `0.00` and the expense `0.00`

#### Scenario: A window that ends on the last day of a month

- GIVEN a signed-in user with a default currency, with an income of `100.00` and an expense of `10.00` on 2040-02-10, and an income of `200.25` and an expense of `20.50` on 2040-02-29
- WHEN the user requests the trend with `dateFrom=2040-01-01` and `dateTo=2040-02-29`
- THEN the trend holds the month `2040-02` with the income `300.25` and the expense `30.50`

### Requirement: A dashboard read with an ended session leads to sign-in

When a read of the dashboard is answered with `UNAUTHORIZED`, the system SHALL redirect the user to sign-in and SHALL NOT show the error card for it. For every other failure the card SHALL show its error message.

#### Scenario: The session has ended

- GIVEN a dashboard read
- WHEN the API answers it with `UNAUTHORIZED`
- THEN the user is redirected to the sign-in page in the current language

#### Scenario: The read fails for another reason

- GIVEN a dashboard read
- WHEN the API is unreachable or answers with a server error
- THEN the read returns the error state that the card shows

### Requirement: The range of the dashboard stays between January 2000 and December of next year

The system SHALL accept the `dateFrom` and `dateTo` of the dashboard URL only when both dates lie between 1 January 2000 and 31 December of the next calendar year. The system SHALL treat a range with a date outside these bounds like a range with a malformed date: it shows the month of the latest transaction, or the current month when there is no such month within the bounds or the month is in the future. The month navigator of the transaction lists has the same bounds. The date fields of the dashboard SHALL offer only dates within these bounds, and no range whose end is before its start.

#### Scenario: A range that leaves the bounds

- GIVEN a user whose latest transaction is dated 2025-02-03
- WHEN the user opens the dashboard with `dateFrom=1999-12-31&dateTo=2000-01-31`, or with a `dateTo` after December of next year
- THEN the dashboard shows the range 2025-02-01 to 2025-02-28

#### Scenario: A range that touches the bounds

- GIVEN that the current year is 2026
- WHEN the user opens the dashboard with `dateFrom=2000-01-01&dateTo=2027-12-31`
- THEN the dashboard uses exactly this range

#### Scenario: The date fields know the bounds

- GIVEN that the current year is 2026 and the dashboard shows 2025-02-01 to 2025-02-28
- WHEN the user opens the date fields
- THEN "From" offers the dates 2000-01-01 to 2025-02-28 and "To" the dates 2025-02-01 to 2027-12-31

#### Scenario: The latest transaction is older than the bounds

- GIVEN a user whose latest transaction is dated 1999-12-31
- WHEN the user opens the dashboard without a range
- THEN the dashboard shows the current month

### Requirement: A malformed date of the latest transaction is an error

When the dashboard opens without a range and the API answers with a latest transaction whose date is empty or not a calendar date, the system SHALL fail the page and SHALL NOT show the current month in its place.

#### Scenario: The latest date is malformed

- GIVEN a latest transaction whose date is empty or `03.02.2025`
- WHEN the default range of the dashboard is resolved
- THEN the read fails with an error that names the value

### Requirement: The dashboard shows a chosen range, or the latest month with transactions

The system SHALL show the range of the URL when both of its dates are valid, in order and within the bounds. When the URL has no range, the system SHALL show the month of the latest transaction. When the URL has only one of the two dates, the system SHALL take the other one from the month of that date: its first day for `dateFrom`, its last day for `dateTo`.

#### Scenario: No range in the URL

- GIVEN a user whose latest transaction is dated 2025-02-03
- WHEN the user opens the dashboard without a range
- THEN the dashboard shows 2025-02-01 to 2025-02-28

#### Scenario: A range in the URL

- GIVEN a dashboard URL with `dateFrom=2025-02-01&dateTo=2025-02-28`
- WHEN the user opens it
- THEN the dashboard shows exactly this range

#### Scenario: Only one date in the URL

- GIVEN a dashboard URL with only `dateTo=2024-12-20`, or with only `dateFrom=2024-02-10`
- WHEN the user opens it
- THEN the dashboard shows 2024-12-01 to 2024-12-20, or 2024-02-10 to 2024-02-29

#### Scenario: One date is malformed

- GIVEN a dashboard URL with a malformed `dateFrom` and a valid `dateTo`
- WHEN the user opens it
- THEN the dashboard shows the month of the latest transaction

### Requirement: A date field changes only its own end of the range

When the user enters a complete date that the field offers, the system SHALL show the range with that date and keep the other date. When the user clears a field, the system SHALL reset only that date and keep the other one. While a date is incomplete, or is not one that the field offers, the system SHALL keep the range; when the user leaves the field, it SHALL show the date of the range again.

#### Scenario: A new date

- GIVEN the dashboard shows 2025-02-01 to 2025-02-28 and the URL has no range
- WHEN the user sets "From" to 2025-01-15
- THEN the dashboard shows 2025-01-15 to 2025-02-28

#### Scenario: A cleared date

- GIVEN the dashboard shows 2024-12-10 to 2024-12-20
- WHEN the user clears "From"
- THEN the dashboard shows 2024-12-01 to 2024-12-20

#### Scenario: A year typed digit by digit

- GIVEN the user types a date into "From"
- WHEN the year has fewer than four digits
- THEN the range does not change
- AND the field keeps what is typed
- AND the range changes once when the fourth digit completes a date that the field offers

#### Scenario: A second change before the first range has loaded

- GIVEN the dashboard shows 2025-02-01 to 2025-02-28 and the user has set "From" to 2025-01-15
- WHEN the user chooses the type "Income", or another "To", before the new range has loaded
- THEN the URL holds both changes
- AND the fields show the range that is loading, and the loaded range once it is there

#### Scenario: The field is left with a date it does not offer

- GIVEN the dashboard shows 2025-02-01 to 2025-02-28
- WHEN the user types 2025-03-01 into "From", or removes only a part of the date, and leaves the field
- THEN the field shows 2025-02-01 again and the range does not change

### Requirement: The type filter narrows the recent transactions

The system SHALL offer the types all, income and expense, and SHALL apply the chosen type to the recent transactions only. The type stays when the range changes.

#### Scenario: One type

- GIVEN a range with transactions of both types
- WHEN the user chooses "Income"
- THEN the recent transactions show only income
- AND the URL holds the type and the same range

#### Scenario: All types

- GIVEN the filter is set to "Income"
- WHEN the user chooses "All"
- THEN the type leaves the URL and the range stays

### Requirement: The cards show the figures of the range

For the chosen range the system SHALL show the income, the expense and the net; the top expense categories with their rank, share and total; all expense categories with their share and total; the spending of each day; and the five latest transactions with a link to the full list. Every amount that the user reads is the amount of the API, formatted in its currency and in the language of the user.

#### Scenario: The summary

- GIVEN a range with an income of 100.00 and an expense of 142.50
- WHEN the dashboard shows the summary
- THEN it shows both amounts and the net of -42.50, and a negative net has the colour of an expense

#### Scenario: The categories

- GIVEN a range with expenses in two categories with the shares 70 and 30
- WHEN the dashboard shows the top categories and the breakdown
- THEN each card lists both in the order of the API, with their totals and a bar as wide as the share

#### Scenario: The daily spending

- GIVEN a range with expenses
- WHEN the user points at a day of the chart
- THEN the tooltip shows the amount of that day

#### Scenario: The recent transactions

- GIVEN a range with transactions
- WHEN the dashboard shows the recent transactions
- THEN it shows the five latest ones with amount, type, category and date
- AND "View all" leads to the list of transactions

#### Scenario: A transaction without a currency

- GIVEN a recent transaction that the API returns with an empty currency
- WHEN the dashboard shows the recent transactions
- THEN the row shows the amount without a currency

### Requirement: The dashboard shows a total that is larger than one amount can be

One transaction holds at most 999,999,999,999.99, and a total has no such limit. For a range whose income, expense or net is above 999,999,999,999.99 in absolute value, every card of the dashboard SHALL show its totals exactly, to the last digit. On every screen width the totals SHALL lie inside their card, also when income, expense and net are all this large, and the tooltip of a chart SHALL lie inside its chart.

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

- GIVEN a user with four incomes and, in one category, two expenses of 999,999,999,999.99 UAH each in one month
- WHEN the user opens the dashboard for this month on a phone, on a tablet or on a desktop
- THEN the summary shows the income UAH 3,999,999,999,999.96, the expense UAH 1,999,999,999,999.98 and the net UAH 1,999,999,999,999.98, each inside the card
- AND the top categories and the breakdown show UAH 1,999,999,999,999.98 for the category, inside their card
- AND no card shows an error

#### Scenario: The tooltips on a phone

- GIVEN the same transactions and a screen 390 pixels wide
- WHEN the user points at the month in the trend, or at the day of the expenses in the daily spending
- THEN the tooltip shows the exact amounts
- AND the whole tooltip lies inside the chart

#### Scenario: The user reads a negative net

- GIVEN a user with two expenses of 999,999,999,999.99 UAH in one month and no income
- WHEN the user opens the dashboard for this month on a phone, on a tablet or on a desktop
- THEN the summary shows the net -UAH 1,999,999,999,999.98 inside the card, on one line together with its minus sign

#### Scenario: A total with more digits than a floating-point number holds

- GIVEN a total of 99999999999999.99
- WHEN a card or the tooltip of a chart shows it
- THEN the user reads 99,999,999,999,999.99, not a rounded value

### Requirement: The trend compares income and expense over twelve months

The system SHALL show the income and the expense of the twelve months that end with the month of `dateTo`, as bars in the colours of the current theme. Its tooltip SHALL show the amounts of the API and SHALL stay inside the chart. The trend SHALL load again only when its months change.

#### Scenario: The months of the trend

- GIVEN a range that ends on 2025-02-28
- WHEN the dashboard reads the trend
- THEN it asks for 2024-03-01 to 2025-02-28

#### Scenario: The tooltip

- GIVEN a month with an income of 300.10 and an expense of 120.50
- WHEN the user points at the month
- THEN the tooltip shows each amount next to its own series, also when both series have the same name

#### Scenario: The outer months on a phone

- GIVEN a screen 390 pixels wide
- WHEN the user points at the first or the last month
- THEN the whole tooltip lies inside the chart

#### Scenario: The theme

- GIVEN the light or the dark theme
- WHEN the dashboard shows the trend
- THEN the bars have the colours of that theme

#### Scenario: Only the start of the range changes

- GIVEN a dashboard with a loaded trend
- WHEN the user changes `dateFrom` and keeps `dateTo`
- THEN the trend stays on the screen while the other cards load

#### Scenario: A malformed month

- GIVEN a trend with a month that is not a `YYYY-MM` value
- WHEN the chart labels its months
- THEN it shows the value as it is

### Requirement: A card without figures says so

The system SHALL show an empty state in a card when the range has no activity for it, or when the user has no default currency; the recent transactions show it only when there are no transactions. When a read fails, the card SHALL show its error message and the other cards SHALL stay usable.

#### Scenario: No activity

- GIVEN a range where all amounts are zero
- WHEN the dashboard shows the summary, the daily spending or the trend
- THEN the card shows its empty state

#### Scenario: No default currency

- GIVEN a user without a default currency
- WHEN the dashboard shows a card with totals
- THEN the card shows its empty state

#### Scenario: A failed read

- GIVEN the read of one card fails
- WHEN the dashboard shows the card
- THEN the card shows its error message

### Requirement: The API names the end of the range that holds no calendar date

The system SHALL reject an analytics request whose `dateFrom` or `dateTo` is not a calendar date with status 400, the code `VALIDATION_ERROR` and a validation message that names the field and says that it must be a calendar date.

#### Scenario: A summary from a date that does not exist

- GIVEN a signed-in user
- WHEN the client sends `GET /api/v1/analytics/summary?dateFrom=2025-02-30&dateTo=2025-03-10`
- THEN the response is 400 with the error code `VALIDATION_ERROR`
- AND its only validation message is `dateFrom must be a calendar date`

### Requirement: The placeholders of the dashboard respect reduced motion

While the cards of the dashboard load, their placeholders SHALL NOT move for a user whose device asks for reduced motion, and SHALL still be visible. For every other user the placeholders SHALL pulse.

#### Scenario: The device asks for reduced motion

- GIVEN a device that asks for reduced motion
- WHEN the dashboard shows the placeholders of its cards
- THEN the placeholders are visible at full opacity and are not animated

#### Scenario: The device does not ask for reduced motion

- GIVEN a device without that setting
- WHEN the dashboard shows the placeholders of its cards
- THEN the placeholders pulse

### Requirement: The dashboard opens the form of a new transaction

The header of the dashboard SHALL show the link "Add transaction" ("Додати транзакцію" in Ukrainian), for every range and type, and also while the cards load, when they are empty and when their reads fail. The link SHALL open the form of a new transaction in the current language, without query parameters, so the form does not take over the range or the type of the dashboard. The link SHALL be reachable with the keyboard and SHALL show a visible focus.

On a screen at least 360 pixels wide, at the normal text size, the link SHALL stand in one line with the title: the title at the start, the link at the end. On a narrower screen or with enlarged text the link MAY move below the title; the title and the link SHALL stay whole, and the header SHALL NOT make the page scroll sideways.

#### Scenario: The link does not depend on the cards

- GIVEN a dashboard whose cards are loading, are empty or could not be read, with or without a chosen type
- WHEN the user looks at the header
- THEN it shows the link "Add transaction"

#### Scenario: The user opens the form

- GIVEN the dashboard of December 2024 with the type "Income", in English or in Ukrainian
- WHEN the user activates the link
- THEN the page `/transactions/new` opens in the same language, without query parameters
- AND the form is an expense of today in the default currency of the user

#### Scenario: The user opens the form with the keyboard

- GIVEN the dashboard
- WHEN the user moves the focus to the link with the Tab key and presses Enter
- THEN the focused link has a visible outline
- AND the form of a new transaction opens

#### Scenario: The user cancels the form

- GIVEN the form that was opened from the dashboard of December 2024 with the type "Income"
- WHEN the user chooses "Cancel"
- THEN the list of transactions opens as it does from the menu: on the month of the latest transaction, without a filter

#### Scenario: The user saves the transaction

- GIVEN the form of a new transaction without query parameters
- WHEN the user saves a transaction dated 2024-03-25
- THEN the list of March 2024 opens and shows the transaction

#### Scenario: The header on a phone

- GIVEN a screen 360 pixels wide and the normal text size, in English or in Ukrainian
- WHEN the user opens the dashboard
- THEN the title and the link stand in one line, the title at the start and the link at the end of the header

#### Scenario: The header with little space

- GIVEN a screen 320 pixels wide, or a header with text of twice the normal size, in English or in Ukrainian
- WHEN the user opens the dashboard
- THEN the title and the link lie inside the header and do not overlap
- AND the whole text of each lies inside its own box, also when it takes more than one line
- AND the header has no side overflow
