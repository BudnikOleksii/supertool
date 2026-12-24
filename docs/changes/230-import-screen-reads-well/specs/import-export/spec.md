# Import and export: delta

## ADDED Requirements

### Requirement: A file size and its unit stay on one line

Wherever the import shows a file size, the system SHALL join the number and its unit with a no-break space (`U+00A0`), in English and in Ukrainian, so that a line never breaks between them.

#### Scenario: The largest accepted size in the hint

- GIVEN the import area without a file, in English or in Ukrainian
- WHEN the hint names the largest accepted size
- THEN the size is `5.2 MB` in English and `5,2 МБ` in Ukrainian
- AND the character between the number and the unit is `U+00A0`

#### Scenario: The size of the chosen file

- GIVEN the import area in English or in Ukrainian
- WHEN the user chooses a file of 1,500,000 bytes
- THEN the size next to the file name is `1.5 MB` in English and `1,5 МБ` in Ukrainian
- AND the character between the number and the unit is `U+00A0`
