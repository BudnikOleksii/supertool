# Import and export

## MODIFIED Requirements

### Requirement: The list of a month can be exported as a CSV or a JSON file

On the list of transactions and on the list of one category, the system SHALL offer an export as CSV and as JSON. The export SHALL cover the month that the list shows, or every month while "All months" is on. On the list of transactions it SHALL also apply the chosen type, category, text search and sort order, and hold the same transactions that the list finds with them on all its pages, up to the limit of an export; on the list of one category it SHALL hold that category only. The browser SHALL save the file under the name the API gives it, or as `transactions.csv` or `transactions.json` when the API gives none.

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

#### Scenario: The export of all months

- GIVEN a list with "All months" on, a search, filters and a sort order
- WHEN the user exports it as CSV or as JSON
- THEN the request has no start date and no end date
- AND the file holds the transactions of every month that the list finds, in the order of the list, up to the limit of an export
