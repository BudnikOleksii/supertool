## ADDED Requirements

### Requirement: Imports of one user at the same moment run one after the other

The system SHALL run the imports of one user one after the other, and an import that waits SHALL NOT fail because of the wait. An import SHALL see the rows and categories of the imports that ended before it. Imports of different users SHALL NOT wait for each other.

#### Scenario: Two files with the same new categories in another order

- GIVEN two files of one user that name the same new categories in opposite order
- WHEN the user imports both at the same moment
- THEN both imports succeed
- AND the account has the rows of both files, and each category once

#### Scenario: The same file twice at the same moment

- GIVEN a file with new rows
- WHEN the user imports it twice at the same moment
- THEN both imports succeed, one adds all rows and the other reports all of them as duplicates
- AND the account has each row once

#### Scenario: The first import takes longer than the limit of a statement

- GIVEN an import that waits for another import of the same user
- WHEN the other import ends only after the time limit that the API sets for one database statement
- THEN the import that waited succeeds

#### Scenario: Another user imports

- GIVEN an import of one user that has not ended
- WHEN another user imports a file
- THEN the second import ends while the first one is still running
