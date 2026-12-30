## ADDED Requirements

### Requirement: The amount of the recurring transaction form accepts a comma as the decimal mark

The form of a new and of an edited recurring transaction SHALL accept a comma or a point as the decimal mark of the amount, in every locale, and SHALL save the same amount for both. The request SHALL hold the amount as a string with a point. An amount with more than one mark, or with more than two digits after the mark, SHALL be refused with the message of an amount that is not valid. The form SHALL NOT take a mark for a separator of thousands.

#### Scenario: A comma as the decimal mark

- GIVEN the form of a new or an edited recurring transaction, in English or in Ukrainian
- WHEN the user types the amount `12,5` or `12,50` and saves
- THEN the request holds the amount `"12.50"`, the same as for `12.5`

#### Scenario: A mark that could separate thousands

- GIVEN the form of a new or an edited recurring transaction
- WHEN the user types `1,234.50`, `1.234,50`, `1,2,3` or `1,234` as the amount and saves
- THEN the form asks for a positive amount with up to two decimals
- AND no request is sent
