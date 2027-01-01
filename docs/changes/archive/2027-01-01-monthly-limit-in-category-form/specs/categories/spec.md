# Categories

## ADDED Requirements

### Requirement: A user sets, changes and removes the monthly limit in the category form

The form of an expense category without a parent SHALL show the optional field "Monthly limit" with a currency. The field SHALL be empty for a new category and for one without a limit, and SHALL hold the stored amount otherwise. A save with a valid amount that was changed SHALL set the limit in the default currency of the user. A save with a cleared field SHALL remove the limit. An empty field SHALL NOT stop a save. A text at the field SHALL say that only expenses in the currency of the limit count, and SHALL name the currency in which a save would leave the limit. The field SHALL have a label, and its texts and its error SHALL be its description for assistive technology.

#### Scenario: A category is created with a limit

- GIVEN a user with the default currency UAH and the form for a new category
- WHEN the user types a name and the limit "5000" and saves
- THEN the category has the limit 5000.00 UAH
- AND its form shows "5000.00" with UAH

#### Scenario: The form says which expenses count

- GIVEN a user with the default currency UAH
- WHEN the user opens the form for a new category
- THEN the field "Monthly limit" is empty and shows UAH
- AND a text says that only expenses in UAH count

#### Scenario: A limit is changed

- GIVEN a main category with a limit of 5000.00 UAH and the default currency UAH
- WHEN the user types "6000.50" in its form and saves
- THEN the category has the limit 6000.50 UAH

#### Scenario: A limit is removed

- GIVEN a main category with a limit
- WHEN the user clears the field and saves
- THEN the category has no limit, and the field is empty when the form is opened again

#### Scenario: A category is saved without a limit

- GIVEN the form for a new category with a typed name
- WHEN the user saves with an empty limit
- THEN the category is created without a limit

### Requirement: The category form checks the monthly limit before it sends it

The field SHALL accept a comma or a point as the decimal mark. When the amount is not more than zero, has more than two decimals or is above 999,999,999,999.99, the form SHALL explain it at the field and SHALL send no request.

#### Scenario: The amount has a comma

- GIVEN the form of an expense category without a parent
- WHEN the user types the limit "1200,5" and saves
- THEN the limit is 1200.50 in the default currency

#### Scenario: The amount is wrong

- GIVEN the form of an expense category without a parent
- WHEN the user saves with the limit "0", "-1", "1.234" or "1000000000000"
- THEN the form explains at the field which amounts are possible and keeps the typed text
- AND no request is sent

#### Scenario: One press saves a corrected amount

- GIVEN the form with the message about a wrong limit
- WHEN the user types a valid amount and presses the save button once
- THEN the category is saved

### Requirement: The category form offers a limit only for a main expense category

For an income category and while a parent is chosen, the form SHALL NOT show the field, SHALL NOT check its value and SHALL set no limit. When the category is an expense without a parent again before the save, the field SHALL be there with the value it had.

#### Scenario: The type is changed to income and back

- GIVEN the form for a new category with the limit "5000"
- WHEN the user changes the type to "Income"
- THEN the field is not shown
- AND it shows "5000" again when the user returns to "Expense"

#### Scenario: A parent is chosen after a limit was typed

- GIVEN the form for a new category with a typed name and a valid or a wrong limit
- WHEN the user chooses a parent and saves
- THEN the field is not shown, and the subcategory is created without a limit

### Requirement: The category form warns that a parent removes the limit

While a parent is chosen for a category with a stored limit, the form SHALL warn that the save removes the limit, and assistive technology SHALL announce the warning when it appears. The warning SHALL go away when the parent is removed. When the user removes the parent of a subcategory, the field SHALL appear empty, and one save SHALL move the category to the top level and set the typed limit.

#### Scenario: A parent is chosen for a category with a limit

- GIVEN the form of a main category with a stored limit
- WHEN the user chooses a parent
- THEN the form warns that the limit will be removed
- AND after the save the category is a subcategory without a limit

#### Scenario: The parent is removed before the save

- GIVEN the form with the warning
- WHEN the user removes the chosen parent
- THEN the warning is gone and the field shows the stored limit

#### Scenario: A subcategory moves to the top level and gets a limit

- GIVEN the form of a subcategory
- WHEN the user removes its parent, types the limit "5000" in the empty field and saves once
- THEN the category is a main category with the limit 5000.00 in the default currency

### Requirement: The category form keeps a limit in another currency until its amount changes

When the stored limit has another currency than the default one, the form SHALL show the amount with its own currency and SHALL say that a changed amount is saved in the default currency. While the amount is unchanged, a save SHALL keep the limit and its currency. Once the amount is changed, the field and the text about the counted expenses SHALL name the default currency, and with the stored amount typed back they SHALL name the stored one again. An amount that is written in another way but has the same value SHALL NOT be a change.

#### Scenario: The form of a limit in another currency is opened

- GIVEN a main category with a limit of 5000.00 UAH and a user with the default currency USD
- WHEN the user opens its form
- THEN the field shows "5000.00" with UAH, and the text says that only expenses in UAH count
- AND the form says that a changed amount is saved in USD

#### Scenario: The category is renamed

- GIVEN the form of a limit of 5000.00 UAH with the default currency USD
- WHEN the user changes only the name and saves
- THEN the request does not contain the limit
- AND the category has the new name and the limit 5000.00 UAH

#### Scenario: The amount is changed

- GIVEN the form of a limit of 5000.00 UAH with the default currency USD
- WHEN the user types "6000"
- THEN the field and the text name USD
- AND a save sets the limit 6000.00 USD

#### Scenario: The stored amount is typed back

- GIVEN the form of a limit of 5000.00 UAH with the default currency USD and a changed amount
- WHEN the user types "5000"
- THEN the field and the text name UAH again
- AND a save keeps the limit 5000.00 UAH

### Requirement: A limit cannot be typed without a default currency

Without a default currency the field SHALL be disabled, and a text SHALL say to choose a default currency in the settings. The rest of the form SHALL work, and a save SHALL keep a stored limit of a category that stays a main one.

#### Scenario: A category is created without a default currency

- GIVEN a user without a default currency and the form for a new category
- WHEN the user types a name and saves
- THEN the field "Monthly limit" cannot be filled in and the text about the settings is shown
- AND the category is created without a limit

#### Scenario: A category with a limit is renamed

- GIVEN a user without a default currency and a main category with a limit of 5000.00 UAH
- WHEN the user changes its name and saves
- THEN the category has the new name and the limit 5000.00 UAH

### Requirement: The category form explains that the default currency has changed

When the API refuses a save with the reason `LIMIT_CURRENCY_NOT_DEFAULT`, the form SHALL say that the default currency has changed and that the page has to be reloaded. It SHALL keep the typed values, and nothing SHALL be saved. For every other refusal with the code `UNPROCESSABLE_ENTITY` the form SHALL show the message about the parent category.

#### Scenario: The currency was changed on another page

- GIVEN a form that was opened with the default currency UAH, and a default currency that was changed to USD on another page after that
- WHEN the user types a name and a limit and saves
- THEN the form says that the currency has changed and the page has to be reloaded
- AND the typed name and limit stay, and no category is created or changed
