# Design

## 1. One rule, two directions

A new file `apps/api/src/modules/transactions/csv-formula-guard.ts` holds the rule and both directions. The export (`format-transactions-as-csv.ts`) and the CSV part of `transactions-import.service.ts` use it, so they cannot drift apart.

- `addFormulaGuard(field)`: puts one `'` before a text that needs the guard.
- `removeFormulaGuard(field)`: takes the first `'` away when the text after it needs the guard. Any other text is returned as it is.

**Which text needs the guard.** The rule of today (the first non-whitespace character is `=`, `+`, `-` or `@`, or the first character is a tab or a carriage return), now applied to the text without its leading apostrophes. So `'=Food` needs the guard too.

| Name | In the file | Read as |
|---|---|---|
| `=Food` | `'=Food` | `=Food` |
| `'=Food` | `''=Food` | `'=Food` |
| `''=Food` | `'''=Food` | `''=Food` |
| `'90s` | `'90s` | `'90s` |

Without the second row, `=Food` and `'=Food` would be the same text in the file, and no import could tell them apart. The protection holds: every text that was guarded before still is, in the same way, and a text that is guarded now starts with an apostrophe, as it did before.

## 2. Where the import removes the guard

In `parseCsvRowList`, on the raw `Category` and `Subcategory` values, before `parseImportRows` trims them.

- Not in `parseImportRows`: the JSON import and the boot seed use it too, and they read a text as it is.
- Not in the other columns: the export never guards `Amount`, its `Date`, `Type` and `Currency` never start with a trigger, and the import does not read `Note`.

The import, its preview, the row keys and the list of similar names all start from these rows, so none of them needs a change.

## 3. Limits that stay

- A CSV that the old export wrote for a category that really is `'=Food` holds `'=Food`, and is read as `=Food`. The file does not say which one was meant (the notes of the story).
- An account that got `'=Food` from an exported file before this change keeps that category. Its old file is now read as `=Food`, so importing that old file again adds the rows once more; a new export of the account does not.
- The API stores no name with whitespace around it. A name written as a tab and `Food` is stored as `Food`, so only the unit tests show a guarded tab.
