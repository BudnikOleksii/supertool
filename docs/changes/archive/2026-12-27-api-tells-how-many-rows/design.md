# Design

## 1. What the token is

The token is the SHA-256, in hex, of a JSON array with:

1. the id of the user,
2. the SHA-256 of the bytes of the uploaded file,
3. the values of the preview: total, new and duplicate rows, the two lists of categories to create, and the clusters of similar names, in a fixed order.

Nothing is stored. The name of the file is not part of it: the same content under another name is the same file.

The token holds what the preview **shows**, not which rows are new. If one row becomes known and another becomes new, the numbers and names can stay equal; the preview then still describes the result, and the import runs. A change of the account that does not touch the file does not reject the import either.

It is not a secret and needs no signature. A user could compute a token, but only for the own account and session, where an import without a token is allowed anyway.

## 2. When it is compared

After the writes and before the commit, in the transaction and under the lock of the user (#342). The service computes the token again from what the import **did**: the inserted rows, the skipped rows, and the names of the categories that were really inserted. If the tokens differ, it throws a 409, and the transaction rolls everything back.

A comparison before the writes, with the reads of the preview repeated under the lock, was not taken. The lock stops only other imports. Creating, renaming or deleting a category and deleting a transaction do not take it, so they could still change the result between the comparison and the writes.

How it fits the layers:

- `seedTransactions` takes an optional check. It calls it with the result inside the transaction, after `storeRecords`. An error of the check passes through `runWithUserImportLock` unchanged, because the lock is already taken then.
- `runImport` passes the check on. The service owns the token and the exception, so the database code knows neither.
- The check needs the names of the created categories, in the order of `deriveCategoryHierarchy`, as in the preview. Take them by filtering the hierarchy with the returned ids; do not rely on the order of `RETURNING`. They are not added to `SeedReport`, which is logged.

The preview reads the keys and the categories in two statements without the lock. A preview taken while an import commits can be wrong; its token then does not match, and the import is rejected.

## 3. The answers

- A token that does not match answers 409 with the code `CONFLICT`, also when it belongs to another file or user, or is empty. The endpoint has no other 409, so the screen needs no new error code.
- `details.rowErrorCount` counts errors, like the list, not rows: a row with two wrong fields counts twice. `details` is a free object in the contract, so the generated types do not show it.
