## MODIFIED Requirements

### Requirement: The categories step is optional

The categories step SHALL offer the default categories and the import of a file, and SHALL let the user skip both. The default categories can be added once in this step. After either of them the step SHALL say what was created and offer to continue. An import whose preview is out of date SHALL behave as on the import page: nothing is imported, the step says so and shows a new preview, and the user confirms again ([import-export](../import-export/spec.md)).

#### Scenario: The default categories are added

- GIVEN the categories step
- WHEN the user adds the default categories
- THEN the number of new categories and subcategories is shown
- AND they cannot be added again in this step
- AND the user can continue

#### Scenario: The default categories cannot be added

- GIVEN the categories step
- WHEN the user adds the default categories and the request fails
- THEN a message says why, and the user can try again

#### Scenario: A file is imported

- GIVEN the categories step
- WHEN the user imports a file
- THEN the numbers of transactions, duplicates, categories and subcategories are shown in place of the import
- AND the user can continue, and the list of transactions shows the imported ones

#### Scenario: The default categories are added after the preview

- GIVEN the categories step with the preview of a file, which names a category to create that is also a default one
- WHEN the user adds the default categories and then starts the import
- THEN nothing is imported and the step says so
- AND the new preview no longer names this category
- AND the file is imported when the user starts the import again

#### Scenario: The step is skipped

- GIVEN the categories step
- WHEN the user skips it
- THEN the dashboard is shown and the account has no categories
