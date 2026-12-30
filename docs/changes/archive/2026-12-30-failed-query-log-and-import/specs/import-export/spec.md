# Import and export

## ADDED Requirements

### Requirement: An import whose category is deleted while it runs is refused

When a category or a subcategory that an import needs is deleted by another request before the import has stored its rows, and the import cannot go on without it, the system SHALL store no transaction and no category of the file, and SHALL answer 409 with the code `CONFLICT` and a message that asks the user to preview the file again. This SHALL hold for an import with and without the token of a preview. The import screen SHALL show the message of an out-of-date preview and the new preview, as for every other 409 of an import. Any other refusal of the database SHALL still be answered with 500.

#### Scenario: A category is deleted after the preview and before the import

- GIVEN the preview of a file with a row of the existing category "Food"
- WHEN "Food" is deleted and the user then imports the file with the token of the preview
- THEN the answer is 409 with the code `CONFLICT`
- AND the import has added no transaction and no category

#### Scenario: A main category is deleted before the import reads the categories

- GIVEN an import that waits to create a category, of a file with a row in a subcategory of the existing category "Food"
- WHEN "Food" is deleted and the import goes on
- THEN the answer is 409 with the code `CONFLICT`
- AND the import has added no transaction and no category

#### Scenario: A main category is deleted before the import creates its subcategory

- GIVEN an import that has read the category "Food" and waits while it creates the subcategories of the file, one of them in "Food"
- WHEN "Food" is deleted and the import goes on
- THEN the answer is 409 with the code `CONFLICT`
- AND the import has added no transaction and no category

#### Scenario: A category is deleted before the import resolves its rows

- GIVEN an import that waits while it creates a subcategory, of a file that also has a row of the existing category "Food"
- WHEN "Food" is deleted and the import goes on
- THEN the answer is 409 with the code `CONFLICT`
- AND the import has added no transaction and no category

#### Scenario: A category is deleted between two batches of rows

- GIVEN an import that waits while it stores its first batch of rows, of a file whose second batch has a row of the existing category "Food"
- WHEN "Food" is deleted and the import goes on
- THEN the answer is 409 with the code `CONFLICT`
- AND the import has added no transaction and no category

#### Scenario: An import without a token

- GIVEN an import without the token of a preview that waits while it stores its first batch
- WHEN a category of its second batch is deleted and the import goes on
- THEN the answer is 409 with the code `CONFLICT`
- AND the import has added no transaction and no category

#### Scenario: The user previews again

- GIVEN the preview of a file on the import screen
- WHEN the import is answered with 409
- THEN the screen says that the data changed after the preview and that nothing was imported, in English and in Ukrainian
- AND it shows a new preview of the same file
