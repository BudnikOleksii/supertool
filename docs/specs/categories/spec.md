# Categories

## Purpose

The income and expense categories of a signed-in user and their hierarchy. A category is a main category or a subcategory of a main category; there is no third level.

## Requirements

### Requirement: The category list shows the main categories and their subcategories

The category list SHALL show every main category with its type, and SHALL show the subcategories of a main category when the user opens it.

#### Scenario: A main category is opened

- GIVEN a main category "Food" with the subcategory "Groceries"
- WHEN the user opens "Food" in the list
- THEN "Groceries" is shown under it

#### Scenario: A main category without subcategories is opened

- GIVEN a main category "Pets" without subcategories
- WHEN the user opens "Pets" in the list
- THEN "No subcategories" is shown under it

#### Scenario: There are no categories

- GIVEN a user without categories
- WHEN the user opens the category list
- THEN "No categories yet" is shown

### Requirement: A user creates and changes a category in a form

The form SHALL take a name, a type and, optionally, a parent category of the same type. After a save the category list SHALL be shown. The name SHALL be unique among the categories with the same parent and type. The form SHALL check the name before it sends it: a name is required and is not longer than 100 characters without the spaces around it. When the server rejects the category, the form SHALL show a message and keep the typed values. The message of the last request SHALL go away as soon as the user submits the form again, before the new request ends, also when that submit breaks a rule of a field and sends no request. When the new request fails as well, its message SHALL be shown, also when it is the same one.

#### Scenario: A category is created

- GIVEN the form for a new category
- WHEN the user types a name and saves
- THEN the category list is shown with the new category

#### Scenario: A subcategory is created

- GIVEN a main income category "Side jobs"
- WHEN the user creates the income category "Tutoring" with the parent "Side jobs"
- THEN "Tutoring" is a subcategory of "Side jobs" in the list

#### Scenario: A category is renamed

- GIVEN a category "Pets"
- WHEN the user changes its name to "Animals" and saves
- THEN the list shows "Animals" and not "Pets"

#### Scenario: The name is empty or too long

- GIVEN the form of a category
- WHEN the user saves without a name, or with a name of 101 characters
- THEN the form names what is wrong with the name and sends nothing

#### Scenario: The name is taken

- GIVEN a main expense category "Pets"
- WHEN the user creates another main expense category "Pets"
- THEN the form shows "A category with this name already exists in this place."
- AND the typed name is still in the field

#### Scenario: The user saves again after an error

- GIVEN the category form with the message of a failed save
- WHEN the user saves again and the new request still runs
- THEN the form shows no message

#### Scenario: The next save breaks a rule of a field

- GIVEN the category form with the message of a failed save
- WHEN the user clears the name and saves
- THEN the old message is gone and the form shows "Enter a category name."
- AND no request is sent

#### Scenario: The next save fails as well

- GIVEN the category form with a typed name and the message of a failed save
- WHEN the user saves again and the new request fails, with the same or another reason
- THEN the form shows only the message of the new failure
- AND it keeps the typed name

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

### Requirement: Categories have two levels

The system SHALL reject with status 422 and the code `UNPROCESSABLE_ENTITY` every request that would make a third level of categories: a new category under a subcategory, a move under a subcategory, a move of a category that has subcategories under a parent, and a delete that would move subcategories to such a place. The category form SHALL offer only main categories as parents, and no parent to a category that has subcategories.

A third level that was stored before this rule SHALL stay as it is. Its categories SHALL stay editable: a change that keeps the stored parent, and a move to the top level, are accepted.

#### Scenario: A new category under a subcategory is rejected

- GIVEN a subcategory "Groceries" of "Food"
- WHEN the user sends `POST /api/v1/transaction-categories` with the parent "Groceries"
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND no category is created

#### Scenario: A move that makes a third level is rejected

- GIVEN a main category "Food" with the subcategory "Groceries", and a main category "Travel"
- WHEN the user sends `PATCH /api/v1/transaction-categories/:id` that moves "Travel" under "Groceries", or "Food" under "Travel"
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND the categories do not change

#### Scenario: The form offers only main categories as parents

- GIVEN a main category "Food" with the subcategory "Groceries"
- WHEN the user opens the list of parents in the form of a new category
- THEN "Food" is offered and "Groceries" is not

#### Scenario: A category that has subcategories gets no parent

- GIVEN a main category "Food" with the subcategory "Groceries", and a main category "Travel"
- WHEN the user opens the list of parents in the form of "Food"
- THEN no category is offered, and the list says that a category with subcategories cannot move under a parent

#### Scenario: The chosen parent became a subcategory in the meantime

- GIVEN a form of a new category with the parent "Groceries" chosen, and "Groceries" moved under "Food" after that
- WHEN the user saves the form
- THEN the form says that this parent category cannot be used
- AND the typed name is still in the field

#### Scenario: A stored third level stays editable

- GIVEN a category that was stored under a subcategory before this rule
- WHEN the user changes its name in the form, which sends the stored parent along
- THEN the name is saved and the parent stays
- AND a move of the category to the top level is accepted too

### Requirement: A category is deleted after a confirmation, and its linked items are moved first

The system SHALL ask for a confirmation before it deletes a category. When the category has subcategories, transactions or recurring transactions, the system SHALL delete it only together with a target for them, and SHALL move them there. One target, `reassignTransactionsToCategoryId`, serves the transactions and the recurring transactions; the subcategories have a target of their own. The moves and the delete SHALL happen all together or not at all. A move SHALL change nothing in a recurring transaction except its category and the time of its last update. A target SHALL have the type of the category. Subcategories go under another main category or to the top level; when a subcategory has subcategories of its own, only the top level is possible. The dialog SHALL stay open while the delete runs. When the delete fails, the dialog SHALL stay open with a message and SHALL keep the chosen targets. When the user confirms again and a new request is sent, the old message SHALL go away before that request ends. When the new request fails as well, its message SHALL be shown.

#### Scenario: A category without linked items is deleted

- GIVEN a category "Animals" without subcategories, transactions and recurring transactions
- WHEN the user confirms its delete
- THEN it is gone from the list

#### Scenario: The subcategories are moved

- GIVEN a main category "Food" with the subcategory "Groceries", and a main category "Pets"
- WHEN the user deletes "Food" and chooses "Pets" for its subcategories
- THEN "Food" is gone and "Groceries" is a subcategory of "Pets"

#### Scenario: No target is chosen for the subcategories

- GIVEN the delete dialog of a category with subcategories
- WHEN the user confirms without a target for them
- THEN the dialog shows "Choose where to move the subcategories." and nothing is deleted

#### Scenario: The category has transactions

- GIVEN a category with transactions and without subcategories
- WHEN the user confirms its delete and the server answers that it has linked items
- THEN the dialog asks where to move the transactions and recurring transactions and deletes nothing until a target is chosen

#### Scenario: Only recurring transactions use the category

- GIVEN a category with a recurring transaction and without transactions and subcategories
- WHEN the user confirms its delete and the server answers that it has linked items
- THEN the dialog asks where to move the transactions and recurring transactions, as for a category with transactions
- AND it deletes nothing until a target is chosen

#### Scenario: No target is sent for recurring transactions

- GIVEN a category with a recurring transaction and without transactions
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` without `reassignTransactionsToCategoryId`
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND nothing is moved or deleted

#### Scenario: The transactions and the recurring transactions are moved together

- GIVEN a category with transactions and recurring transactions, and another category of the same type
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` with the other category as `reassignTransactionsToCategoryId`
- THEN the response is 204, the category is gone, and all its transactions and recurring transactions are in the other category

#### Scenario: A moved recurring transaction keeps its values

- GIVEN a category with a recurring transaction
- WHEN the category is deleted with a target
- THEN the recurring transaction has the target as its category
- AND its type, amount, currency, note, start date, interval, step, end date and next date are unchanged

#### Scenario: The target of recurring transactions is not valid

- GIVEN a category with a recurring transaction
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` with `reassignTransactionsToCategoryId` set to a category of the other type, an unknown category, a category of another user or the category itself
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND nothing is moved or deleted

#### Scenario: The delete fails after the target of the transactions was accepted

- GIVEN a category with a transaction, a recurring transaction and a subcategory
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` with a valid `reassignTransactionsToCategoryId` and without a target for the subcategory
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND the transaction, the recurring transaction and the subcategory stay in the category

#### Scenario: The server rejects the chosen targets

- GIVEN the delete dialog with a chosen target
- WHEN the user confirms and the server answers with the code `UNPROCESSABLE_ENTITY` and without a reason that the dialog knows
- THEN the dialog shows "The items cannot be moved this way. Fill in every field, or reload the page and choose again."
- AND it keeps the chosen targets, and nothing is moved or deleted

#### Scenario: A target would make a third level

- GIVEN a main category whose subcategories should move under a subcategory, or whose subcategory has a subcategory and should move under another category
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` with that target
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND nothing is moved or deleted

#### Scenario: The delete is still running

- GIVEN a confirmed delete without an answer yet
- WHEN the user presses Escape or "Cancel"
- THEN the dialog stays open until the answer comes

#### Scenario: The user confirms again after an error

- GIVEN the delete dialog of a category without linked items, with the message of a failed request
- WHEN the user confirms again and the new request still runs
- THEN the dialog stays open and shows no message

#### Scenario: The user confirms again after the targets were rejected

- GIVEN the delete dialog with chosen targets and the message of a failed request
- WHEN the user confirms again and the new request still runs
- THEN the dialog stays open with the chosen targets and shows no message

#### Scenario: The next request fails as well

- GIVEN the delete dialog with the message of a failed request
- WHEN the user confirms again and the new request fails
- THEN the dialog stays open and shows only the message of the new failure
- AND it keeps the targets when some were chosen

### Requirement: An item that gets into a category while its delete runs is treated as a linked item

When another request adds a transaction, a recurring transaction or a subcategory to a category while a `DELETE /api/v1/transaction-categories/:id` for it runs, the system SHALL answer as for a category that had the item before the delete. Without a target for the new item, the system SHALL answer with status 422 and the code `UNPROCESSABLE_ENTITY`, and SHALL move and delete nothing. With a valid target, the system SHALL delete the category and SHALL move the new item to the target together with the other linked items.

#### Scenario: A transaction or a recurring transaction is added during a delete without a target

- GIVEN a category "Food" without linked items, and another request that has written a transaction or a recurring transaction with "Food" and has not finished
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` for "Food" without a target, and the other request finishes after that
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND "Food" and the new item in it are unchanged

#### Scenario: A transaction is added during a delete that names a target only for the subcategories

- GIVEN a main category "Food" with the subcategory "Groceries", a main category "Pets", and another request that has written a transaction with "Food" and has not finished
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` for "Food" with only `reassignChildrenToParentId` set to "Pets", and the other request finishes after that
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND "Groceries" is still a subcategory of "Food", and nothing is moved or deleted

#### Scenario: A transaction or a recurring transaction is added during a delete with a target

- GIVEN a category "Food" with a transaction, a category "Pets" of the same type, and another request that has written a transaction or a recurring transaction with "Food" and has not finished
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` for "Food" with "Pets" as `reassignTransactionsToCategoryId`, and the other request finishes after that
- THEN the response is 204 and "Food" is gone
- AND the earlier transaction and the new item are in "Pets"

#### Scenario: A subcategory is added during a delete without a target

- GIVEN a main category "Food" without linked items, and another request that has written the subcategory "Lunch" of "Food" and has not finished
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` for "Food" without a target, and the other request finishes after that
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND "Food" is still there with the subcategory "Lunch"

#### Scenario: A subcategory is added during a delete with a target

- GIVEN a main category "Food" without linked items, a main category "Pets" of the same type, and another request that has written the subcategory "Lunch" of "Food" and has not finished
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` for "Food" with `reassignChildrenToParentId` set to "Pets" or to `null`, and the other request finishes after that
- THEN the response is 204 and "Food" is gone
- AND "Lunch" is a subcategory of "Pets", or a main category when the target was `null`

### Requirement: The delete dialog asks for subcategories that were added after the page had loaded

When a delete is refused with the code `UNPROCESSABLE_ENTITY`, the system SHALL read the category list again, and the dialog SHALL stay open. When the category has subcategories in the new list, the dialog SHALL ask where to move them, SHALL offer the places of the new list, and SHALL keep a target that was already chosen. The user SHALL be able to finish the delete without a reload of the page.

#### Scenario: A subcategory was added on another page

- GIVEN the category list with the main category "Food" without subcategories, and the subcategory "Groceries" that was added to "Food" on another page after that
- WHEN the user confirms the delete of "Food"
- THEN the dialog stays open and asks where to move the subcategories
- AND nothing is moved or deleted

#### Scenario: The user finishes without a reload

- GIVEN the delete dialog of "Food" that asks where to move the subcategories after a refused delete
- WHEN the user chooses "Top level (no parent)" and confirms
- THEN "Food" is gone and "Groceries" is a main category

#### Scenario: The user confirms without a target for the new subcategory

- GIVEN the delete dialog of "Food" that asks where to move the subcategories after a refused delete
- WHEN the user confirms without a target for them
- THEN the dialog shows "Choose where to move the subcategories." and sends no request

#### Scenario: A target for the transactions was chosen before

- GIVEN the delete dialog with a chosen target for the transactions, and a subcategory that was added after the page had loaded
- WHEN the user confirms and the delete is refused
- THEN the dialog also asks where to move the subcategories and keeps the chosen target

### Requirement: A subcategory does not move to a place where its name is taken

When a subcategory of the deleted category would move to a place that has a category with the same name and type, the system SHALL answer with status 422, the code `UNPROCESSABLE_ENTITY` and `details.reason` set to `SUBCATEGORY_NAME_TAKEN`, and SHALL move and delete nothing. The place is another main category or the top level. The deleted category itself counts as a category of its place. The answer SHALL be the same when another request adds the category with that name while the delete runs. The dialog SHALL stay open, SHALL say that the names collide, SHALL keep the chosen targets, and SHALL let the user choose another place. The message SHALL be in the language of the user.

#### Scenario: The other main category has a subcategory with the same name

- GIVEN a main category "Food" with the subcategory "Groceries" and a transaction, and a main category "Pets" with a subcategory "Groceries"
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` for "Food" with "Pets" as both targets
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY` and the reason `SUBCATEGORY_NAME_TAKEN`
- AND the categories and the transaction are unchanged

#### Scenario: The top level has a category with the same name

- GIVEN a main category "Food" with the subcategory "Groceries", and a main category "Groceries" of the same type
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` for "Food" with `reassignChildrenToParentId: null`
- THEN the response is 422 with the reason `SUBCATEGORY_NAME_TAKEN`, and nothing is moved or deleted

#### Scenario: The subcategory has the name of the deleted category

- GIVEN a main category "Food" with a subcategory "Food"
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` for the main category with `reassignChildrenToParentId: null`
- THEN the response is 422 with the reason `SUBCATEGORY_NAME_TAKEN`, and nothing is moved or deleted

#### Scenario: The name is taken while the delete runs

- GIVEN a main category "Food" with the subcategory "Lunch", a main category "Pets", and another request that has written a subcategory "Lunch" of "Pets" and has not finished
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` for "Food" with `reassignChildrenToParentId` set to "Pets", and the other request finishes after that
- THEN the response is 422 with the reason `SUBCATEGORY_NAME_TAKEN`, and nothing is moved or deleted

#### Scenario: The dialog names the collision

- GIVEN the delete dialog with a chosen place for the subcategories where a name is taken
- WHEN the user confirms
- THEN the dialog shows "A subcategory has the same name as a category in the chosen place. Choose another place, or rename one of them first."
- AND it keeps the chosen targets

#### Scenario: The user chooses another place

- GIVEN the delete dialog with the message that the names collide
- WHEN the user chooses a place where the name is free and confirms
- THEN the category is gone and its subcategories are in that place

#### Scenario: The collision is shown in Ukrainian

- GIVEN a user who reads the application in Ukrainian
- WHEN the delete is refused because a name is taken
- THEN the dialog shows "Підкатегорія має таку саму назву, як категорія в обраному місці. Оберіть інше місце або спершу перейменуйте одну з них."

### Requirement: A null category name is rejected

The system SHALL reject a `PATCH /api/v1/transaction-categories/:id` request whose `name` is `null` with status 400 and the code `VALIDATION_ERROR`, and SHALL leave the category unchanged.

#### Scenario: A null category name is rejected

- GIVEN a signed-in user with a category `"Flights"` under the parent `"Travel"`
- WHEN the user sends `PATCH /api/v1/transaction-categories/:id` for `"Flights"` with `name: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR`
- AND a following `GET /api/v1/transaction-categories` still returns the category with the name `"Flights"` under `"Travel"`

### Requirement: A field left out of a category update keeps its stored value

The system SHALL leave the stored `name` or `parentId` of a category unchanged when the update request does not contain that field, and SHALL treat `parentId: null` as a move to the top level.

#### Scenario: Only the name is sent

- GIVEN a signed-in user with a category `"Flights"` under the parent `"Travel"`
- WHEN the user sends `PATCH /api/v1/transaction-categories/:id` for `"Flights"` with only `name: "Trains"`
- THEN the response is 200 with `name: "Trains"` and the parent `"Travel"`

#### Scenario: A null parent moves the category to the top level

- GIVEN a signed-in user with a category `"Flights"` under the parent `"Travel"`
- WHEN the user sends `PATCH /api/v1/transaction-categories/:id` for `"Flights"` with only `parentId: null`
- THEN the response is 200 with `name: "Flights"` and `parentId: null`

### Requirement: A failed read of the categories is not shown as an empty list

When the categories cannot be read for a reason other than an ended session, the system SHALL show the generic error message of the screen on the category list, on the forms that create and edit a category and on the forms that create and edit a transaction, and SHALL NOT show an empty list, an empty form or a redirect as if there were no categories. When the session has ended, the system SHALL redirect to sign-in.

#### Scenario: The category list cannot be read

- GIVEN a signed-in user with categories
- WHEN the read of the categories fails and the user opens the category list
- THEN the page shows the generic error message
- AND it does not show "No categories yet"

#### Scenario: A form that needs the categories cannot be filled

- GIVEN a signed-in user
- WHEN the read of the categories fails and the user opens the form of a category or a transaction
- THEN the page shows the generic error message instead of the form

#### Scenario: The session has ended

- GIVEN a user whose session has ended
- WHEN the user opens the category list
- THEN the user is on the sign-in page

### Requirement: An expired session on a category action is shown with a link to sign-in

When the session of the user ended before a category is created, changed or deleted, the system SHALL show a message that the session has expired with a link to sign-in, SHALL NOT leave the page by itself, and SHALL keep the typed values.

#### Scenario: The category form keeps the typed name

- GIVEN a user who typed the name of a new category and whose session ended after that
- WHEN the user submits the form
- THEN the form shows "Your session has expired. Sign in again to continue."
- AND the typed name is still in the field
- AND the link "Sign in" leads to the sign-in page

### Requirement: The category picker works with the keyboard

The category picker of the transaction form and of the transaction filters SHALL open on ArrowDown on its closed trigger, with the focus on the selected category or, without a selection, on the first option. In an open list the system SHALL move the focus with ArrowDown and ArrowUp from one end to the other, with Home and End to the first and the last option, and with typed characters to the next option whose name starts with them. A Space typed without a pause after another character SHALL be a character of the search and SHALL NOT select an option; at any other time Space SHALL select the option with the focus. ArrowRight and ArrowLeft SHALL move the focus between the main categories and the subcategories, and Escape SHALL close the picker. Except for that Space, none of these keys SHALL change the selected category.

#### Scenario: ArrowDown opens the closed picker

- GIVEN the picker is closed and the category "Groceries" of "Food" is selected
- WHEN the user presses ArrowDown on the trigger
- THEN the picker is open with the subcategories of "Food"
- AND the focus is on "Groceries"
- AND the selected category is still "Groceries"

#### Scenario: ArrowDown opens the picker without a selection

- GIVEN the picker is closed and no category is selected
- WHEN the user presses ArrowDown on the trigger
- THEN the picker is open and the focus is on the first option

#### Scenario: The arrows wrap at the ends of a list

- GIVEN the picker is open and the focus is on the last option of a list
- WHEN the user presses ArrowDown
- THEN the focus is on the first option of the same list
- AND ArrowUp moves it back to the last option

#### Scenario: Home and End go to the ends of a list

- GIVEN the picker is open and the focus is on an option
- WHEN the user presses End and then Home
- THEN the focus is on the last option and then on the first option of the same list

#### Scenario: Typing finds an option

- GIVEN the picker is open with the main categories "Food" and "Transport" and the focus is on "Food"
- WHEN the user types "t"
- THEN the focus is on "Transport" and its subcategories are shown

#### Scenario: Letters typed quickly are one search

- GIVEN the picker is open and the focus is in a list with "Groceries", "Cafe" and "Clothes"
- WHEN the user types "c" and "l" without a pause, and "g" after a pause
- THEN the focus is on "Clothes" and then on "Groceries"

#### Scenario: A Space inside a search is a character

- GIVEN the picker is open and the focus is in a list with "Eating home" and "Eating out"
- WHEN the user types "eating o" without a pause
- THEN the focus is on "Eating out"
- AND no category is selected by the Space

#### Scenario: A Space after a pause is not part of a search

- GIVEN the picker is open and the user typed "c" and then paused
- WHEN the user presses Space
- THEN the option with the focus is selected

#### Scenario: The arrows move between the two lists

- GIVEN the picker is open and the focus is on a subcategory of "Food"
- WHEN the user presses ArrowLeft and then ArrowRight
- THEN the focus is on "Food" in the list of main categories and then on the first option of its subcategories

#### Scenario: Escape closes the picker

- GIVEN the picker is open
- WHEN the user presses Escape
- THEN the picker is closed, the focus is on the trigger and the selected category is unchanged

### Requirement: The open category picker stays on the screen

The open category picker SHALL be aligned with the left edge of its trigger, and with the right edge when it would otherwise reach past the right edge of the screen.

#### Scenario: The picker does not fit to the right of the trigger

- GIVEN a trigger so close to the right edge of the screen that the open picker does not fit
- WHEN the user opens the picker
- THEN the picker is aligned with the right edge of the trigger

### Requirement: The closed category picker shows the whole name of the chosen category

The closed category picker of the transaction form, of the recurring transaction form and of the transaction filters SHALL show the whole name of the chosen category, with the name of its main category before it. A name that does not fit on one line SHALL continue on the next lines inside the field, also when it has no space, and the page SHALL NOT scroll sideways. The user SHALL NOT need to open the list, to point at the field or to focus it to read the name. In the two forms the accessible name of the field SHALL hold the whole name too. A field whose name fits on one line SHALL keep the height of the other fields.

#### Scenario: A long name in a form

- GIVEN the transaction form or the recurring transaction form, on a desktop or on a phone
- WHEN the user chooses a subcategory whose name does not fit on one line together with the name of its main category
- THEN the closed field shows both names in full, inside its border
- AND the names stay in full when the pointer is on the field and when the field has the focus of the keyboard
- AND the page has no sideways scroll

#### Scenario: A long name without a space

- GIVEN a main category and a subcategory of it, each with a name of 100 letters without a space
- WHEN the user chooses the subcategory in one of the two forms
- THEN the closed field shows both names in full, inside its border

#### Scenario: A screen reader reads a long name

- GIVEN one of the two forms with a chosen category whose name does not fit on one line
- WHEN a screen reader reads the category field
- THEN its name is "Category, " with the whole text of the field

#### Scenario: The list opens under a higher field

- GIVEN the transaction form with a chosen category whose name takes several lines
- WHEN the user opens the list
- THEN the list is under the field and does not cover the name

#### Scenario: A long name in the filters

- GIVEN the transaction list on a phone
- WHEN the user filters it by a category whose name does not fit on one line
- THEN the closed field shows the whole name inside its border

#### Scenario: A short name

- GIVEN one of the two forms
- WHEN the chosen category fits on one line
- THEN the category field is as high as the other fields

### Requirement: A null parent of a new category is rejected

The system SHALL reject a `POST /api/v1/transaction-categories` request whose `parentId` is `null` with status 400 and the code `VALIDATION_ERROR`, and SHALL create nothing. A request without `parentId` SHALL create a main category.

#### Scenario: A new category with a null parent

- GIVEN a signed-in user
- WHEN the user sends `POST /api/v1/transaction-categories` for "Travel" with `parentId: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names `parentId`
- AND no category "Travel" is created

#### Scenario: A new category without a parent

- GIVEN a signed-in user
- WHEN the user sends `POST /api/v1/transaction-categories` for "Travel" without `parentId`
- THEN the response is 201 with `parentId: null`

### Requirement: A null target for the transactions of a deleted category is rejected

The system SHALL reject a `DELETE /api/v1/transaction-categories/:id` request whose `reassignTransactionsToCategoryId` is `null` with status 400 and the code `VALIDATION_ERROR`, whether or not the category has transactions or recurring transactions, and SHALL move and delete nothing. Without the field, the system SHALL delete a category that has no linked items, and SHALL reject the delete of a category with transactions or recurring transactions with status 422 and the code `UNPROCESSABLE_ENTITY`.

#### Scenario: A null target for a category without linked items

- GIVEN a category "Pets" without subcategories, transactions and recurring transactions
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` with `reassignTransactionsToCategoryId: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names `reassignTransactionsToCategoryId`
- AND "Pets" is still in the list

#### Scenario: A null target for a category with transactions

- GIVEN a category "Groceries" with a transaction
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` with `reassignTransactionsToCategoryId: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names `reassignTransactionsToCategoryId`
- AND "Groceries" and its transaction are unchanged

#### Scenario: No target for a category without linked items

- GIVEN a category "Pets" without subcategories, transactions and recurring transactions
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` without a target
- THEN the response is 204 and "Pets" is gone from the list

#### Scenario: No target for a category with transactions

- GIVEN a category "Groceries" with a transaction
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` without a target
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND nothing is moved or deleted

### Requirement: The API contract documents the validation answer of the category endpoints

The OpenAPI document of the API SHALL list the status 400 with the error body of the API, `ErrorResponseDto`, for `POST /api/v1/transaction-categories`, `PATCH /api/v1/transaction-categories/:id` and `DELETE /api/v1/transaction-categories/:id`.

#### Scenario: The validation answer is in the contract

- GIVEN the OpenAPI document built from the API
- WHEN the responses of creating, updating and deleting a category are read
- THEN each of the three lists 400, and its JSON body refers to `ErrorResponseDto`

### Requirement: A category request with the character U+0000 is rejected

The system SHALL reject a request to the category endpoints with status 400, the code `VALIDATION_ERROR` and a validation message that names the field, when a string field of the body, a query parameter of the endpoint or the `:id` holds the character U+0000. Such a request SHALL store, change, move and delete nothing. Other control characters SHALL NOT be a reason to reject a name.

#### Scenario: A category name or a parent with U+0000

- GIVEN a signed-in user with a stored category
- WHEN the user creates or changes a category with U+0000 in `name` or in `parentId`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names the field
- AND no category is created and the stored one is unchanged

#### Scenario: A target of a deleted category with U+0000

- GIVEN a category with a transaction and a subcategory
- WHEN the user deletes it with U+0000 in `reassignTransactionsToCategoryId` or in `reassignChildrenToParentId`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names the field
- AND nothing is moved or deleted

#### Scenario: A category id with U+0000

- GIVEN a signed-in user with a stored category
- WHEN the client sends `PATCH` or `DELETE /api/v1/transaction-categories/a%00b`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names `id`
- AND the stored category is unchanged

#### Scenario: A category name with another control character

- GIVEN a signed-in user
- WHEN the user creates a category whose name holds U+0001 between two letters
- THEN the response is 201 and the name is stored unchanged

#### Scenario: An unknown category id without U+0000

- GIVEN a signed-in user
- WHEN the client changes or deletes a category with an unknown id that does not hold U+0000
- THEN the response is 404 with the error code `NOT_FOUND`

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

### Requirement: The placeholders of the category list respect reduced motion

While the rows of the category list load, their placeholders SHALL NOT move for a user whose device asks for reduced motion, and SHALL still be visible. For every other user the placeholders SHALL pulse.

#### Scenario: The device asks for reduced motion

- GIVEN a device that asks for reduced motion
- WHEN the categories page shows the placeholders of its rows
- THEN the placeholders are visible at full opacity and are not animated

#### Scenario: The device does not ask for reduced motion

- GIVEN a device without that setting
- WHEN the categories page shows the placeholders of its rows
- THEN the placeholders pulse

### Requirement: The rows of the category list fit a phone

On a phone, the row of a category whose buttons do not fit next to its name SHALL show the buttons directly under the name, without an empty band between them. A row whose buttons fit SHALL stay on one line. The whole name SHALL be readable, and the page SHALL NOT scroll sideways. The rows of subcategories SHALL follow the same rule. A tap on the row of a main category outside its buttons SHALL open or close the category.

#### Scenario: The buttons do not fit next to the name

- GIVEN a main category "Дохід (програмування)" and a main category "Їжа"
- WHEN the user opens the category list on a phone, in English or in Ukrainian
- THEN the buttons of "Дохід (програмування)" are under its name
- AND the space between the name and the buttons is not larger than the space above the buttons in the row of "Їжа"

#### Scenario: A short name on a phone

- GIVEN a main category "Їжа"
- WHEN the user opens the category list on a phone
- THEN the name and the buttons are on one line

#### Scenario: A long name on a desktop

- GIVEN a main category "Дохід (програмування)" with a subcategory of the same name
- WHEN the user opens the category list on a desktop and opens the main category
- THEN in both rows the name and the buttons are on one line

#### Scenario: The longest name without a space

- GIVEN a main category and a subcategory of it, each with a name of 100 letters without a space
- WHEN the user opens the category list on a phone and opens the main category
- THEN both names and their buttons are inside their rows
- AND the page has no sideways scroll

#### Scenario: The area to tap of a row

- GIVEN a main category "Дохід (програмування)" whose buttons are under its name
- WHEN the user taps the free place next to the buttons on a phone
- THEN the category opens

#### Scenario: A subcategory with a long name

- GIVEN a main category with the subcategories "Чай" and "Дохід (програмування)"
- WHEN the user opens the main category on a phone, in Ukrainian
- THEN the buttons of "Дохід (програмування)" are directly under its name
- AND the name and the buttons of "Чай" are on one line

### Requirement: A save of the category form without an answer can be tried again

When the save of a new or of an edited category gets no answer, for example because the connection is lost, the page SHALL stay, and the form SHALL keep the typed values, show the general error message and enable its button again.

#### Scenario: The connection is lost while a category is saved

- GIVEN the form of a new or an edited category with a typed name, and a lost connection
- WHEN the user saves
- THEN the form shows "Something went wrong. Please try again." and keeps the typed name
- AND its button is enabled

#### Scenario: The connection is back

- GIVEN the category form with the message of a save without an answer
- WHEN the connection is back and the user saves again
- THEN the category list is shown with the typed name

### Requirement: A delete of a category without an answer can be tried again

When the delete of a category gets no answer, for example because the connection is lost, it SHALL count as failed: the page SHALL stay, and the dialog SHALL stay open with the general error message, SHALL keep the chosen targets and SHALL enable its button again.

#### Scenario: The connection is lost during the delete of a category without linked items

- GIVEN the delete dialog of a category without linked items, and a lost connection
- WHEN the user confirms
- THEN the dialog stays open and says "Something went wrong. Please try again."
- AND it asks for no target

#### Scenario: The connection is lost after the targets were chosen

- GIVEN the delete dialog of a category with chosen targets, and a lost connection
- WHEN the user confirms
- THEN the dialog stays open, says "Something went wrong. Please try again." and keeps the chosen targets

#### Scenario: The connection is back after a failed delete of a category

- GIVEN the delete dialog with chosen targets and the message of a delete without an answer
- WHEN the connection is back and the user confirms again
- THEN the category is gone from the list and its linked items are in the chosen targets

### Requirement: The focus stays in the dialog after a failed delete of a category

When the delete of a category fails or gets no answer, and the confirm button lost the keyboard focus because of the request, the system SHALL put the focus back on the confirm button of the open dialog, also when the dialog now asks for a target. A focus that the user moved to another element while the delete ran SHALL stay there.

#### Scenario: The focus after a failed delete of a category

- GIVEN the open delete dialog of a category
- WHEN the user confirms with the button and the delete fails or gets no answer
- THEN the dialog stays open with a message
- AND the focus is on the confirm button

#### Scenario: The focus when the dialog starts to ask for a target

- GIVEN the open delete dialog of a category that shows no target field
- WHEN the user confirms with the button and the server answers that the category has linked items
- THEN the dialog asks for a target
- AND the focus is on the confirm button of the dialog

#### Scenario: The user moved the focus during the delete of a category

- GIVEN a confirmed delete with a chosen target that still runs
- WHEN the user moves the focus to a target field and the delete fails
- THEN the focus stays on that field

### Requirement: The category field of a form shows its focus also to a user of the mouse

When a failed save of the transaction form or of the recurring transaction form moves the focus to the category field, the field SHALL show a focus ring, whether the user saved with the mouse or with the keyboard.

#### Scenario: The transaction form is saved with the mouse without a category

- GIVEN the transaction form with every value except the category
- WHEN the user clicks the save button with the mouse
- THEN the focus is on the category field and the field shows a focus ring

#### Scenario: The recurring transaction form is saved with the mouse without a category

- GIVEN the recurring transaction form with every value except the category
- WHEN the user clicks the save button with the mouse
- THEN the focus is on the category field and the field shows a focus ring

### Requirement: A main expense category can have one monthly limit

The API SHALL store at most one monthly limit for a main expense category: an amount and the currency it was set in. Every answer that returns a category SHALL hold `monthlyLimit`, either an object with `amount`, a string with two decimals, and `currency`, or `null` without a limit. A category SHALL have no limit until a client sets one. `POST` and `PATCH /api/v1/transaction-categories` SHALL accept `monthlyLimit`, and a new limit SHALL replace the old one.

#### Scenario: A category is created with a limit

- GIVEN a user with the default currency UAH
- WHEN the client creates the expense category "Food" with a limit of `"5000"` UAH
- THEN the response is 201 with the limit `"5000.00"` UAH
- AND the list of categories returns the same limit

#### Scenario: A category has no limit

- GIVEN a user with the default currency UAH
- WHEN the client creates the expense category "Food" without `monthlyLimit`
- THEN the response is 201 with `monthlyLimit: null`
- AND the list of categories returns `monthlyLimit: null` for it

#### Scenario: A limit is replaced

- GIVEN the main category "Food" with a limit of 5000.00 UAH
- WHEN the client updates it with only a limit of `"6000.5"` UAH
- THEN the response is 200 with the limit `"6000.50"` UAH, and the name does not change

#### Scenario: The largest limit is exact

- GIVEN a user with the default currency UAH
- WHEN the client sets a limit of `"999999999999.99"` UAH and reads the category
- THEN the amount is `"999999999999.99"`

#### Scenario: Categories that were stored before limits existed

- GIVEN a database with categories from before this feature
- WHEN the API starts and applies its migrations
- THEN every category is still there and has no limit

### Requirement: A limit changes only when a client changes it

The API SHALL keep the stored amount and currency of a limit when an update does not contain `monthlyLimit`, and SHALL remove the limit when it contains `null`. A change of the default currency of the user SHALL change no stored limit. The API SHALL reject a create request with `monthlyLimit: null` with status 400 and the code `VALIDATION_ERROR`, and SHALL create nothing.

#### Scenario: A category is renamed after the default currency changed

- GIVEN the main category "Food" with a limit of 5000.00 UAH
- WHEN the user changes the default currency to USD, and the client then updates the category with only a new name
- THEN the category has the new name and the limit 5000.00 UAH

#### Scenario: The default currency changes

- GIVEN categories with limits in UAH
- WHEN the user changes the default currency to USD
- THEN the list of categories returns the same amounts in UAH

#### Scenario: A limit is removed

- GIVEN the main category "Food" with a limit
- WHEN the client updates it with only `monthlyLimit: null`
- THEN the response is 200 with `monthlyLimit: null`

#### Scenario: A new category with a null limit

- GIVEN a signed-in user
- WHEN the client creates the expense category "Food" with `monthlyLimit: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR`
- AND no category is created

### Requirement: A malformed limit is rejected

The API SHALL reject a create or update request with status 400 and the code `VALIDATION_ERROR`, and SHALL store nothing, when the amount of the limit is not a string, is not more than zero, has more than two decimals or is above 999,999,999,999.99, when the amount or the currency is missing, when the currency is not a code that the API knows, or when the limit is not one object.

#### Scenario: The amount is wrong

- GIVEN the main category "Food" with a limit of 5000.00 UAH
- WHEN the client updates the limit with the amount `5000` as a number, `"0"`, `"-1"`, `"1.234"` or `"1000000000000"`
- THEN the response is 400 with the error code `VALIDATION_ERROR`
- AND the limit is still 5000.00 UAH

#### Scenario: A part of the limit is missing or unknown

- GIVEN a signed-in user
- WHEN the client sends a limit without an amount, without a currency, or with the currency `"XXX"`
- THEN the response is 400 with the error code `VALIDATION_ERROR`

#### Scenario: The limit is a list

- GIVEN a signed-in user
- WHEN the client sends a list that holds a valid limit as `monthlyLimit`
- THEN the response is 400 with the error code `VALIDATION_ERROR`

### Requirement: A limit is accepted only in the default currency

The API SHALL reject a limit in a known currency that is not the default currency of the user at that moment, and every limit of a user without a default currency, with status 422, the code `UNPROCESSABLE_ENTITY` and `details.reason` set to `LIMIT_CURRENCY_NOT_DEFAULT`, and SHALL store nothing. No other refusal of a category request SHALL have this reason.

#### Scenario: The limit has another currency

- GIVEN a user with the default currency USD
- WHEN the client creates a main expense category with a limit in UAH, or sets such a limit on an existing one
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY` and the reason `LIMIT_CURRENCY_NOT_DEFAULT`
- AND no category is created or changed

#### Scenario: The user has no default currency

- GIVEN a user who has not chosen a default currency
- WHEN the client creates a main expense category with a limit, or sets a limit on an existing one
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY` and the reason `LIMIT_CURRENCY_NOT_DEFAULT`
- AND no category is created or changed

### Requirement: Only a main expense category accepts a limit

The API SHALL reject a limit with status 422 and the code `UNPROCESSABLE_ENTITY` when the category is an income category or would have a parent after the request. The state after the request SHALL decide, not the one before it. A refused request SHALL change nothing in the category. The database SHALL itself refuse a limit that is not more than zero, a limit without a currency, and a limit on an income category or on a subcategory.

#### Scenario: An income category

- GIVEN a user with the default currency UAH
- WHEN the client creates an income category with a limit in UAH, or sets one on an existing income category
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`, and nothing is created or changed

#### Scenario: A new subcategory

- GIVEN the main category "Food" of a user with the default currency UAH
- WHEN the client creates an expense category under "Food" with a limit in UAH
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`, and nothing is created

#### Scenario: A subcategory moves to the top level and gets a limit

- GIVEN the subcategory "Groceries" of "Food"
- WHEN the client updates it with `parentId: null` and a limit of `"5000"` UAH in one request
- THEN the response is 200, and "Groceries" is a main category with the limit 5000.00 UAH

#### Scenario: A subcategory gets a limit without a move

- GIVEN the subcategory "Groceries" of "Food"
- WHEN the client updates it with a new name and a limit, without `parentId`
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND the name, the parent and the limit of "Groceries" do not change

#### Scenario: A main category gets a parent and a limit

- GIVEN the main categories "Travel", with a limit of 5000.00 UAH, and "Food"
- WHEN the client updates "Travel" with the parent "Food" and a limit of `"6000"` UAH in one request
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND "Travel" is still a main category with the limit 5000.00 UAH

#### Scenario: A wrong limit is written past the API

- GIVEN stored categories
- WHEN a statement in the database stores a limit of 0, a limit without a currency, or a limit on an income category or on a subcategory
- THEN the database refuses the statement

### Requirement: A category that gets a parent loses its limit

When an update moves a category with a limit under a parent, the API SHALL remove the limit in the same step. The limit SHALL NOT come back when the category returns to the top level. When one request sets a limit and another one moves the category under a parent at the same moment, the category SHALL have no limit in the end, and neither request SHALL end with a 500.

#### Scenario: A category moves under a parent and back

- GIVEN the main categories "Travel", with a limit, and "Food"
- WHEN the client moves "Travel" under "Food" and then back to the top level
- THEN both responses are 200 with `monthlyLimit: null`

#### Scenario: The limit is set just before the move

- GIVEN a request that sets a limit on "Travel", and a request that moves "Travel" under "Food" and waits for the first one
- WHEN both have ended
- THEN both responses are 200, and "Travel" is a subcategory without a limit

#### Scenario: The limit is set just after the move

- GIVEN a request that moves "Travel" under "Food", and a request that sets a limit on "Travel" and waits for the first one
- WHEN both have ended
- THEN the move is answered with 200 and the limit with 422, and "Travel" is a subcategory without a limit

### Requirement: The delete of a category changes no other limit

When a category is deleted, the API SHALL remove its limit with it, and SHALL NOT change the limits of the categories that take its transactions or its subcategories.

#### Scenario: The linked items move to other categories

- GIVEN "Food" with a limit, a transaction and a subcategory, "Travel" with another limit, and "Pets" without one
- WHEN the client deletes "Food", and its transaction and its subcategory move to "Travel" or to "Pets"
- THEN "Food" and its limit are gone, "Travel" has the limit it had, and "Pets" has none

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
