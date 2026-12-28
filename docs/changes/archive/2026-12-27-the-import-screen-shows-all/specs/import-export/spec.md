## ADDED Requirements

### Requirement: The screen says when it does not list every error of a file

Under the errors of the rows, the system SHALL list the errors that the API returns, at most 50. When the file has more errors than the list, the system SHALL say how many errors the list shows and how many the file has. When the list holds every error, it SHALL show no total. The keyboard SHALL reach the list, so that it can be scrolled.

#### Scenario: The file has more errors than the list

- GIVEN a file with 60 errors
- WHEN the user starts the preview
- THEN 50 errors are listed
- AND the screen says "Showing the first 50 of 60 errors."

#### Scenario: The list holds every error

- GIVEN a file with 2 errors
- WHEN the user starts the preview
- THEN both are listed and no total is shown

#### Scenario: The errors appear with the import

- GIVEN the preview of a file
- WHEN the import is refused with more errors than the list holds
- THEN the screen says how many errors there are, as it does for the preview

#### Scenario: The keyboard reaches the list of errors

- GIVEN a list of errors that is longer than its box
- WHEN the user moves through the page with the keyboard
- THEN the list takes the focus

### Requirement: The screen imports only what its preview says

The system SHALL send the token of the preview that the user sees with the import. When the API answers that this preview is out of date, the system SHALL import nothing, SHALL say so, and SHALL replace the preview with a new one of the same file. It SHALL import only after the user starts the import again. The controls SHALL stay locked until the new preview is shown. The message SHALL go away when the user starts the import or a preview again, or replaces or removes the file.

#### Scenario: The data did not change

- GIVEN the preview of a file
- WHEN the user starts the import
- THEN the import is sent with the token of this preview
- AND the report is shown

#### Scenario: The data changed after the preview

- GIVEN the preview of a file with six new rows
- WHEN two of these rows are imported in another tab, and the user then starts the import
- THEN nothing is imported
- AND the screen says that the data changed after the preview and that nothing was imported
- AND the preview says four new rows and two duplicates

#### Scenario: The user confirms the new preview

- GIVEN the new preview after the message that nothing was imported
- WHEN the user starts the import
- THEN the import is sent with the token of the new preview
- AND the report says that four transactions were imported

#### Scenario: No new row is left

- GIVEN the preview of a file with new rows
- WHEN all of them are imported in another tab, and the user then starts the import
- THEN the message and a preview without new rows are shown
- AND the import cannot be started

#### Scenario: The new preview fails

- GIVEN an import that was refused because its preview is out of date
- WHEN the new preview fails
- THEN the screen says that nothing was imported and shows the error of the preview
- AND the old preview is gone and the preview can be started again

#### Scenario: The data changes again

- GIVEN the new preview after the message that nothing was imported
- WHEN the data changes once more and the user starts the import
- THEN the message goes away while the request runs and is shown again after it
- AND nothing is imported and another new preview is shown

## MODIFIED Requirements

### Requirement: The import says what it did

After an import the system SHALL replace the form with a report: the transactions imported, the duplicates skipped, the categories and subcategories created, and the names of categories that look alike. The report SHALL link to the transactions and to the dashboard, and both SHALL show the new data. A failed import SHALL keep the preview, so that the user can try again, unless it failed because the preview is out of date.

#### Scenario: The import succeeds

- GIVEN the preview of a file with new rows
- WHEN the user starts the import
- THEN the report shows the number of transactions, duplicates and categories
- AND the list of transactions shows the imported ones

#### Scenario: The file has names that look alike

- GIVEN a file with the subcategories "Coffee" and "coffee"
- WHEN it is imported
- THEN the report names both and says that they are separate categories

#### Scenario: The import fails

- GIVEN the preview of a file
- WHEN the import gets no answer
- THEN a general message is shown under the preview and the import can be started again

#### Scenario: The session ends before the import

- GIVEN the preview of a file and a session that has ended
- WHEN the user starts the import
- THEN a message with a link to sign-in is shown and nothing is imported

#### Scenario: Two clicks at once

- GIVEN a chosen file
- WHEN the user clicks the button of the preview or of the import twice at once
- THEN one request is sent
