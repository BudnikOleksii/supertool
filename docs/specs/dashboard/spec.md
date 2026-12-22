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
