# Dashboard: delta for #227

## ADDED Requirements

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
