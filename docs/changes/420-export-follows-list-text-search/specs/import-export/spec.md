# Import and export

## MODIFIED Requirements

### Requirement: The list of a month can be exported as a CSV or a JSON file

On the list of transactions and on the list of one category, the system SHALL offer an export as CSV and as JSON. The export SHALL cover the month that the list shows. On the list of transactions it SHALL also apply the chosen type, category, text search and sort order, and hold the same transactions that the list finds with them on all its pages, up to the limit of an export; on the list of one category it SHALL hold that category only. The browser SHALL save the file under the name the API gives it, or as `transactions.csv` or `transactions.json` when the API gives none.

#### Scenario: The formats of the export

- GIVEN a list of transactions
- WHEN the user opens the export menu
- THEN it offers CSV and JSON, in this order

#### Scenario: The month is exported in the chosen format

- GIVEN a month with transactions
- WHEN the user chooses CSV or JSON
- THEN a file of that format with the transactions of the month is downloaded

#### Scenario: The export follows the filter of the list

- GIVEN a list that is filtered by the type "Income"
- WHEN the user exports it as JSON
- THEN the file holds income only

#### Scenario: The export follows the text search of the list

- GIVEN a list with a text search, a type and a category
- WHEN the user exports it as CSV or as JSON
- THEN the file holds only the transactions that the list finds with this search and these filters

#### Scenario: The export of a list without a text search

- GIVEN a list without a text search, or an export request whose search is empty or only spaces
- WHEN the list is exported
- THEN the file holds every transaction that matches the other filters

#### Scenario: The API gives no file name

- GIVEN an answer of the API without a file name
- WHEN the user exports the list as CSV or JSON
- THEN the file is called `transactions.csv` or `transactions.json`

#### Scenario: The export fails

- GIVEN an export that the API rejects or does not answer
- WHEN the user chooses a format
- THEN a message under the export button says that the export could not be created
- AND no file is downloaded

## ADDED Requirements

### Requirement: The export refuses a search that the list refuses

The API SHALL check the parameter `search` of the export by the rules of the list of transactions: one text of at most 200 characters without the character U+0000. It SHALL refuse any other value with status 400, the code `VALIDATION_ERROR` and the same validation messages as the list, for CSV and for JSON.

#### Scenario: A search that is not valid

- GIVEN a signed-in user
- WHEN the client exports transactions with a `search` of 201 characters, with U+0000 in it, or given twice
- THEN the response is 400 with the error code `VALIDATION_ERROR`
- AND its validation messages are those of the list for the same `search`

#### Scenario: The longest search

- GIVEN a signed-in user
- WHEN the client exports transactions with a `search` of 200 characters
- THEN the response is 200
