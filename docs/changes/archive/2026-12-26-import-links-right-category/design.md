# Design

## 1. How an old key proves another parent

The import key is a hash of date, category name, subcategory name, type, amount, currency and row index. The names in the file are not stored, so the command rebuilds the key: it takes the stored fields of the transaction and the name of its subcategory, and tries the names of the user's main categories as the parent with every row index below `TRANSACTION_IMPORT_MAX_ROWS` (3000; the seed file is shorter).

- The key matches with the name of the current parent, and that parent has the type of the transaction: the parent is right. The name of the current parent is tried first, so most transactions cost one pass.
- The key matches with the name of the current parent, but that parent has the other type: the link is wrong. The type is a part of the key, so a match proves the type of the row too, and a main category is identified by (name, type).
- The key matches with another name: the link is wrong.
- Nothing matches: the transaction was edited after the import, or its category was renamed or its old parent deleted. The key proves nothing. The command prints the number of these on a line of its own, so that a low count of wrong links is not read as a proof that all others are right.

Only transactions with an import key and a subcategory are checked this way. The type is checked for every transaction. One transaction can be in both counts: when the subcategory and its parent both have the other type, the type is wrong and so is the parent. So the sum of the two counts can be higher than the number of wrong transactions.

Limits:

- When the user moved a subcategory to another parent on purpose, or moved a transaction from "Food / Other" to "Transport / Other", the key still names the old parent, and the command counts the transaction. The stored data cannot tell these cases from a wrong link of the import.
- An imported transaction that is now in a main category is not checked by its key, so it is in none of the parent counts. Its type is checked.

## 2. The preview has one entry per category

`topLevelCategoriesToCreateList` and `childCategoriesToCreateList` are lists of names, and the contract does not change. When the import creates two categories with one name, the name is in the list twice. A list without repeats would still count too few, and a text such as "parent / name" would change the screen for every import.

`ImportPreviewPanel` uses the name as the React key, which was safe only while the API removed repeats. So the key, and nothing visible, changes in the same PR.

## 3. Read only by the database

The command runs its queries in a `read only` transaction. PostgreSQL then refuses any write, also one that a later change adds by mistake.
