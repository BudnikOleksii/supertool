# Categories

## ADDED Requirements

### Requirement: A main expense category can have one monthly limit

The API SHALL store at most one monthly limit for a main expense category: an amount and the currency it was set in. Every answer that returns a category SHALL hold `monthlyLimit`, either an object with `amount`, a string with two decimals, and `currency`, or `null` without a limit. A category SHALL have no limit until a client sets one. `POST` and `PATCH /api/v1/transaction-categories` SHALL accept `monthlyLimit`, and a new limit SHALL replace the old one.

#### Scenario: A category is created with a limit

- GIVEN a user with the default currency UAH
- WHEN the client creates the expense category "Food" with a limit of `"5000"` UAH
- THEN the response is 201 with the limit `"5000.00"` UAH
- AND the list of categories returns the same limit

#### Scenario: A category has no limit

- GIVEN a user with the default currency UAH
- WHEN the client creates the expense category "Food" without `monthlyLimit`
- THEN the response is 201 with `monthlyLimit: null`
- AND the list of categories returns `monthlyLimit: null` for it

#### Scenario: A limit is replaced

- GIVEN the main category "Food" with a limit of 5000.00 UAH
- WHEN the client updates it with only a limit of `"6000.5"` UAH
- THEN the response is 200 with the limit `"6000.50"` UAH, and the name does not change

#### Scenario: The largest limit is exact

- GIVEN a user with the default currency UAH
- WHEN the client sets a limit of `"999999999999.99"` UAH and reads the category
- THEN the amount is `"999999999999.99"`

#### Scenario: Categories that were stored before limits existed

- GIVEN a database with categories from before this feature
- WHEN the API starts and applies its migrations
- THEN every category is still there and has no limit

### Requirement: A limit changes only when a client changes it

The API SHALL keep the stored amount and currency of a limit when an update does not contain `monthlyLimit`, and SHALL remove the limit when it contains `null`. A change of the default currency of the user SHALL change no stored limit. The API SHALL reject a create request with `monthlyLimit: null` with status 400 and the code `VALIDATION_ERROR`, and SHALL create nothing.

#### Scenario: A category is renamed after the default currency changed

- GIVEN the main category "Food" with a limit of 5000.00 UAH
- WHEN the user changes the default currency to USD, and the client then updates the category with only a new name
- THEN the category has the new name and the limit 5000.00 UAH

#### Scenario: The default currency changes

- GIVEN categories with limits in UAH
- WHEN the user changes the default currency to USD
- THEN the list of categories returns the same amounts in UAH

#### Scenario: A limit is removed

- GIVEN the main category "Food" with a limit
- WHEN the client updates it with only `monthlyLimit: null`
- THEN the response is 200 with `monthlyLimit: null`

#### Scenario: A new category with a null limit

- GIVEN a signed-in user
- WHEN the client creates the expense category "Food" with `monthlyLimit: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR`
- AND no category is created

### Requirement: A malformed limit is rejected

The API SHALL reject a create or update request with status 400 and the code `VALIDATION_ERROR`, and SHALL store nothing, when the amount of the limit is not a string, is not more than zero, has more than two decimals or is above 999,999,999,999.99, when the amount or the currency is missing, when the currency is not a code that the API knows, or when the limit is not one object.

#### Scenario: The amount is wrong

- GIVEN the main category "Food" with a limit of 5000.00 UAH
- WHEN the client updates the limit with the amount `5000` as a number, `"0"`, `"-1"`, `"1.234"` or `"1000000000000"`
- THEN the response is 400 with the error code `VALIDATION_ERROR`
- AND the limit is still 5000.00 UAH

#### Scenario: A part of the limit is missing or unknown

- GIVEN a signed-in user
- WHEN the client sends a limit without an amount, without a currency, or with the currency `"XXX"`
- THEN the response is 400 with the error code `VALIDATION_ERROR`

#### Scenario: The limit is a list

- GIVEN a signed-in user
- WHEN the client sends a list that holds a valid limit as `monthlyLimit`
- THEN the response is 400 with the error code `VALIDATION_ERROR`

### Requirement: A limit is accepted only in the default currency

The API SHALL reject a limit in a known currency that is not the default currency of the user at that moment, and every limit of a user without a default currency, with status 422, the code `UNPROCESSABLE_ENTITY` and `details.reason` set to `LIMIT_CURRENCY_NOT_DEFAULT`, and SHALL store nothing. No other refusal of a category request SHALL have this reason.

#### Scenario: The limit has another currency

- GIVEN a user with the default currency USD
- WHEN the client creates a main expense category with a limit in UAH, or sets such a limit on an existing one
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY` and the reason `LIMIT_CURRENCY_NOT_DEFAULT`
- AND no category is created or changed

#### Scenario: The user has no default currency

- GIVEN a user who has not chosen a default currency
- WHEN the client creates a main expense category with a limit, or sets a limit on an existing one
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY` and the reason `LIMIT_CURRENCY_NOT_DEFAULT`
- AND no category is created or changed

### Requirement: Only a main expense category accepts a limit

The API SHALL reject a limit with status 422 and the code `UNPROCESSABLE_ENTITY` when the category is an income category or would have a parent after the request. The state after the request SHALL decide, not the one before it. A refused request SHALL change nothing in the category. The database SHALL itself refuse a limit that is not more than zero, a limit without a currency, and a limit on an income category or on a subcategory.

#### Scenario: An income category

- GIVEN a user with the default currency UAH
- WHEN the client creates an income category with a limit in UAH, or sets one on an existing income category
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`, and nothing is created or changed

#### Scenario: A new subcategory

- GIVEN the main category "Food" of a user with the default currency UAH
- WHEN the client creates an expense category under "Food" with a limit in UAH
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`, and nothing is created

#### Scenario: A subcategory moves to the top level and gets a limit

- GIVEN the subcategory "Groceries" of "Food"
- WHEN the client updates it with `parentId: null` and a limit of `"5000"` UAH in one request
- THEN the response is 200, and "Groceries" is a main category with the limit 5000.00 UAH

#### Scenario: A subcategory gets a limit without a move

- GIVEN the subcategory "Groceries" of "Food"
- WHEN the client updates it with a new name and a limit, without `parentId`
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND the name, the parent and the limit of "Groceries" do not change

#### Scenario: A main category gets a parent and a limit

- GIVEN the main categories "Travel", with a limit of 5000.00 UAH, and "Food"
- WHEN the client updates "Travel" with the parent "Food" and a limit of `"6000"` UAH in one request
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND "Travel" is still a main category with the limit 5000.00 UAH

#### Scenario: A wrong limit is written past the API

- GIVEN stored categories
- WHEN a statement in the database stores a limit of 0, a limit without a currency, or a limit on an income category or on a subcategory
- THEN the database refuses the statement

### Requirement: A category that gets a parent loses its limit

When an update moves a category with a limit under a parent, the API SHALL remove the limit in the same step. The limit SHALL NOT come back when the category returns to the top level. When one request sets a limit and another one moves the category under a parent at the same moment, the category SHALL have no limit in the end, and neither request SHALL end with a 500.

#### Scenario: A category moves under a parent and back

- GIVEN the main categories "Travel", with a limit, and "Food"
- WHEN the client moves "Travel" under "Food" and then back to the top level
- THEN both responses are 200 with `monthlyLimit: null`

#### Scenario: The limit is set just before the move

- GIVEN a request that sets a limit on "Travel", and a request that moves "Travel" under "Food" and waits for the first one
- WHEN both have ended
- THEN both responses are 200, and "Travel" is a subcategory without a limit

#### Scenario: The limit is set just after the move

- GIVEN a request that moves "Travel" under "Food", and a request that sets a limit on "Travel" and waits for the first one
- WHEN both have ended
- THEN the move is answered with 200 and the limit with 422, and "Travel" is a subcategory without a limit

### Requirement: The delete of a category changes no other limit

When a category is deleted, the API SHALL remove its limit with it, and SHALL NOT change the limits of the categories that take its transactions or its subcategories.

#### Scenario: The linked items move to other categories

- GIVEN "Food" with a limit, a transaction and a subcategory, "Travel" with another limit, and "Pets" without one
- WHEN the client deletes "Food", and its transaction and its subcategory move to "Travel" or to "Pets"
- THEN "Food" and its limit are gone, "Travel" has the limit it had, and "Pets" has none
