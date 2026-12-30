# Delta: categories

## ADDED Requirements

### Requirement: A change of the type removes a parent of the other type

When the user changes the type in the form of a new category, the form SHALL remove a chosen parent that does not have the new type, and SHALL NOT bring it back when the user returns to the old type. A choice of the type that is already chosen SHALL keep the parent.

#### Scenario: The type is changed after a parent was chosen

- GIVEN the form of a new category with a typed name, the type "Expense" and the parent "Food"
- WHEN the user changes the type to "Income"
- THEN no parent is chosen
- AND a save creates a main income category

#### Scenario: The user returns to the old type

- GIVEN the form of a new category whose parent a change of the type removed
- WHEN the user chooses the old type again
- THEN no parent is chosen

#### Scenario: The same type is chosen again

- GIVEN the form of a new category with the type "Expense" and the parent "Food"
- WHEN the user chooses "Expense" again
- THEN the parent is still "Food"
