# Delta: categories

## ADDED Requirements

### Requirement: A change of the type removes a parent of the other type

When the user changes the type in the form of a new category, the form SHALL remove the chosen parent, also one that is no longer offered, and SHALL NOT bring it back when the user returns to the old type. A choice of the type that is already chosen SHALL keep the parent.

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

## MODIFIED Requirements

### Requirement: A chosen category that is no longer offered is shown as unknown

The parent field of the category form and the two target fields of the delete dialog SHALL show "Unknown category" when the chosen category is not among the offered ones. This SHALL look and read different from a field where nothing is chosen, which shows its placeholder. The choice SHALL stay until the user picks another category or, in the form of a new category, changes the type, and the system SHALL send it with the form or the delete.

#### Scenario: A chosen parent leaves the list

- GIVEN the form of a new category with the parent "Food" chosen
- WHEN the list of categories is read again and no longer has "Food"
- THEN the parent field shows "Unknown category" and not its placeholder
- AND a save sends "Food" as the parent

#### Scenario: A chosen target leaves the list

- GIVEN the delete dialog with a target chosen in both fields
- WHEN the list of categories is read again and no longer has these targets
- THEN both fields show "Unknown category"
- AND the confirmation sends the chosen targets

#### Scenario: Nothing is chosen

- GIVEN the delete dialog with its target fields
- WHEN the user has not chosen a target
- THEN the field shows its placeholder

#### Scenario: The list is opened and closed

- GIVEN a field that shows "Unknown category"
- WHEN the user opens its list and closes it without a pick
- THEN the field still shows "Unknown category" and the choice has not changed
