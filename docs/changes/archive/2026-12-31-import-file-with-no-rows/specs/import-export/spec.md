## ADDED Requirements

### Requirement: A file without transactions is refused with its reason

When a CSV or JSON file is not empty but holds no row, the system SHALL refuse its preview and its import and change no data. The API SHALL answer with the status 400, the code `VALIDATION_ERROR` and the reason `NO_TRANSACTIONS` in the details. The screen SHALL say in the language of the user that the file has no transactions, and SHALL NOT point to a list of issues.

#### Scenario: A CSV file with only a header line

- GIVEN a CSV file whose only line is `Date,Category,Subcategory,Type,Amount,Currency,Note`
- WHEN the user starts the preview
- THEN the screen says "The file has no transactions. Choose a file with at least one transaction."
- AND it shows no list of errors and no text that points to one

#### Scenario: A JSON file with an empty list

- GIVEN a JSON file with the content `[]`
- WHEN the user starts the preview
- THEN the screen says "The file has no transactions. Choose a file with at least one transaction."
- AND it shows no list of errors and no text that points to one

#### Scenario: The message in Ukrainian

- GIVEN the import page in Ukrainian, and a CSV file with only a header line or a JSON file with an empty list
- WHEN the user starts the preview
- THEN the screen says "У файлі немає транзакцій. Оберіть файл, у якому є принаймні одна транзакція."

#### Scenario: The answer of the API

- GIVEN a CSV file with only a header line, or a JSON file with an empty list
- WHEN the preview or the import of the file is requested
- THEN the API answers with the code `VALIDATION_ERROR` and the reason `NO_TRANSACTIONS`, and nothing is written

#### Scenario: A file that is refused for another reason

- GIVEN a file with a wrong row
- WHEN the user starts the preview
- THEN the API gives no reason `NO_TRANSACTIONS`, and the screen lists the errors of the rows as before
