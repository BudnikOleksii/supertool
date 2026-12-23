# Dashboard

## Purpose

The analytics of a signed-in user for a chosen period: the summary, the category breakdown, the monthly trend, the daily spending and the top categories. This file holds the requirements added by stories so far; the baseline requirements of the area are added by the ARCH-08 slice migrations.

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
