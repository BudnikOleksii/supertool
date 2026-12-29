# A form tells on each field why it is wrong

Concept: #408

## Problem

A user saves the form of a transaction, or of a recurring transaction, with a mistake. The message appears under the field and is announced once, but it is not tied to the field. A user of a screen reader who comes back to the field does not hear why it is wrong.

The currency and the category are worse. They are not marked as wrong for assistive technology, and the focus does not move to them. When only the category is missing, everyone who works with the keyboard has to look for it. The currency also says only its value, for example "EUR", and the category only its name, so the user does not hear what the field holds.

This was read in the code and not tried with a screen reader. How many users have the problem is not known.

## Goals

- After a failed save the user is on the first wrong field, also when it is the currency or the category.
- A user of a screen reader hears on a wrong field its name, that it is wrong, and why.
- On the currency and the category the user hears the name of the field and the chosen value.

## Non-goals

- The other forms: sign-in, sign-up, password, profile, category, deletion of the account, and the currency of the onboarding. The owner chose the smaller version. They can follow later on the same base.
- The currency and category fields on other screens, for example the filters of the transactions: they stay as they are.
- New texts of errors, new rules for values, or a new look of the forms.
- Errors that the server returns after the save: they stay a general message under the form.

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| 1 | What is the scope? | Only the form of a transaction and the form of a recurring transaction. Each field with an error is tied to its message. After a failed save the focus moves to the first wrong field, the currency and the category included. | owner, comment 8192245044 |
| 2 | What do the currency and the category say besides the error? | The name of the field and the chosen value ("Currency, EUR", "Category, Taxi"); without a choice, the name and the placeholder. Only in the two forms of decision 1. | owner, comment 8192245044 |
| 3 | Which field is the first wrong one? | The first from the top of the screen. The focus lands on the closed field, and the list does not open by itself. | announced in comment 8192096711, accepted in comment 8192245044 |
| 4 | Do the texts and the look change? | No. A message is still announced as soon as it appears. | announced in comment 8192096711, accepted in comment 8192245044 |
| 5 | What happens to the hint of the start date? | It stays. The field is described by the hint and by the error. | announced in comment 8192096711, accepted in comment 8192245044 |
| 6 | What happens to errors from the server? | They stay a general message under the form and are not tied to a field. | announced in comment 8192096711, accepted in comment 8192245044 |

## Assumptions

No question of the grilling is open. Two details follow from the decisions, but the owner was not asked about them:

- In the two forms a screen reader may announce the category as another kind of control than the button of today, because a button cannot be marked as invalid. For a user who sees the screen nothing changes.
- The type and the interval of a recurring transaction always have a valid value, so they get no new behaviour.

## How it works

**A failed save.** The user saves a form with one or more wrong values. The messages appear under their fields as today, nothing is sent, and the focus moves to the first wrong field from the top. On the currency and the category the list stays closed; the keys that open it today still do.

**On a wrong field.** A screen reader reads the name of the field, its value, that it is invalid, and the message. The start date of a recurring transaction keeps its hint and adds the error to it.

**After a correction.** When the message goes away, the field is no longer invalid and no longer described by it. When messages appear and go away does not change in either form.

**Without an error.** The currency and the category say their name and their value or placeholder. The other fields read as today.

**Existing data.** Nothing changes: no API, database or money is touched.

## Architecture impact

None. The parts of the design system and the category picker get optional inputs, and the two form slices use them. There is no new layer, slice, port or dependency.

## Stories

| Story | Result | Depends on |
|---|---|---|
| `01-transaction-form-errors` | The form of a transaction leads to the first wrong field, and each field says why it is wrong | none |
| `02-recurring-form-errors` | The form of a recurring transaction does the same, its dates and step included | `01-transaction-form-errors` |
