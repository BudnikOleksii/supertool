## ADDED Requirements

### Requirement: A chosen category that is no longer offered is shown as unknown

The parent field of the category form and the two target fields of the delete dialog SHALL show "Unknown category" when the chosen category is not among the offered ones. This SHALL look and read different from a field where nothing is chosen, which shows its placeholder. The choice SHALL stay until the user picks another category, and the system SHALL send it with the form or the delete.

#### Scenario: The type changes after a parent was chosen

- GIVEN the form of a new expense category with the parent "Food" chosen
- WHEN the user changes the type to income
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

### Requirement: The parent field and the target fields open from the keyboard

ArrowDown, Enter and Space on the closed parent field of the category form, or on a closed target field of the delete dialog, SHALL open its list and highlight the chosen category, or the first option when no offered category is chosen. A click SHALL open the list without a highlight. Closed and open, the field SHALL be the only combobox of the control: its name SHALL be the chosen category, and it SHALL say whether the list is open.

#### Scenario: A category is chosen

- GIVEN a closed field with a chosen category
- WHEN the user presses ArrowDown, Enter or Space on it
- THEN the list is open and the chosen category is highlighted
- AND the choice has not changed

#### Scenario: No category is chosen

- GIVEN a closed field without a choice, or with an unknown one
- WHEN the user presses ArrowDown, Enter or Space on it
- THEN the list is open and the first option is highlighted

#### Scenario: The field is clicked

- GIVEN a closed field
- WHEN the user clicks it
- THEN the list is open and no option is highlighted

#### Scenario: A screen reader reads the field

- GIVEN a field with a chosen category
- WHEN its list is closed, and then open
- THEN there is one combobox with the name of the chosen category both times
- AND it says first that the list is closed and then that it is open
