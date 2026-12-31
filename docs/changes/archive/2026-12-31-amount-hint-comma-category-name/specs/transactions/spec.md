## ADDED Requirements

### Requirement: The amount hint of the transaction form has the decimal mark of the language

The empty amount field of the form of a new and of an edited transaction SHALL show the hint `0,00` in Ukrainian and `0.00` in English. The hint SHALL NOT limit what the user types: both marks are accepted in every language.

#### Scenario: The hint in Ukrainian

- GIVEN the transaction form in Ukrainian
- WHEN the amount is empty
- THEN the field shows the hint `0,00`

#### Scenario: The hint in English

- GIVEN the transaction form in English
- WHEN the amount is empty
- THEN the field shows the hint `0.00`
