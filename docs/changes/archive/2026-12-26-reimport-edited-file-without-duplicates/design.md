# Design

## 1. The form of the key

The new key is `v2:<sha256 of the content>:<ordinal>`. The content is the same list of fields as today, without the row index: date, category, subcategory, type, amount and currency, normalised and joined with `U+001F`. The ordinal starts at 0 and counts the identical rows of the file from the top.

- The prefix tells a new key from an old one, which is 64 hexadecimal characters. Without it, an old key of row 1 would equal the new key of the second identical row.
- The ordinal is outside the hash. So one hash proves the content of a transaction, and `db:count-wrong-links` needs no search over positions for a new key.

## 2. A key that cannot be converted

The old key is a hash of the content and the position. When a transaction was edited or moved, or its category was renamed or got another parent, the stored fields no longer give that hash, and the original content is lost. Such a transaction **keeps its old key**, and the import compares both kinds.

For the identical rows of a file (one content, n rows):

1. A row whose new key exists is known.
2. For the rows that are left, the import computes the old key of this content for the positions 0 to `TRANSACTION_IMPORT_MAX_ROWS - 1`, and looks for it among the old keys of the account. Each old key that is found makes one more row known.
3. The rest is new and is inserted with its new key.

Why every position, and not only the one in the file: after a rename of "Food" every transaction of it keeps its old key. If the user then adds a row at the top of the file, all positions are different, and a comparison by position would import all of them again.

Why the old keys are counted, and not bound to an ordinal: with three identical rows of which the first was edited, the migration can prove only two and gives them the ordinals 0 and 1. The row with the ordinal 2 is then known by the old key of the first one.

The import does not rewrite the old keys that it finds. The next import finds them again in the same way, and it stays true that an import changes no existing transaction.

Cost: the search runs only for contents with rows left after step 1, and only while the account has old keys. Try the positions of the file first, and stop when no row is left. The worst case is 3000 new rows in an account with at least one old key: 9 million hashes, about 3.6 s with `hash` of `node:crypto` and 5.2 s with `createHash` (the hashes alone, measured on the development machine; the whole preview of such a file took 6.2 s). Use `hash`. This blocks the process for that time, which is accepted for a local tool with one user.

## 3. The migration

Drizzle runs SQL files, and Postgres has `sha256`, so the migration is one `UPDATE` and needs no code at the start of the API:

- take the transactions whose key matches `^[0-9a-f]{64}$`, with the names of their category and its parent (a category without a parent is the category, and the subcategory is empty);
- build the content: `concat_ws(E'\x1f', to_char(date, 'YYYY-MM-DD'), …, amount::text, currency)`;
- find the position with a lateral `generate_series(0, 2999)` and `LIMIT 1`, comparing `encode(sha256(convert_to(…, 'UTF8')), 'hex')`; the bound is written as a number, because a migration must not change when the constant does;
- number the proven rows of one user and one content by their position, from 0;
- set `import_key`, and no other column.

The unique index cannot fail in between: a new key never equals an old one, and the numbering makes the new keys unique for a user. A trial with 3000 synthetic transactions took 6.4 s in `postgres:16`. The time grows with the number of imported transactions, and the API starts only after it.

## 4. Item 7 of DEBT-02 is closed without code

A transaction without a key was entered by hand, and two equal ones have to be possible. A unique index of Postgres does not treat two NULL values as equal by default, so a partial index `WHERE import_key IS NOT NULL` would accept and refuse exactly the same rows. The import and the seed always write a key, so no row of theirs bypasses `ON CONFLICT`.

## 5. A known row creates no category

Today the import creates the categories of all rows, also of the known ones. After a rename of "Food" to "Groceries", the same file adds no transaction, but it creates an empty "Food" again, and the boot seed does so at every start. The story wants an edited file to add only the new row, so the categories come from the new rows only, in the import, in the seed and in the preview.

## 6. Limits

- Duplicates that the old key made are not repaired. The migration gives them the ordinals 0 and 1. If the file later gets a real second identical row, that row counts as known. If the user deletes the transaction with the ordinal 0, the next import of the file adds it again, as for every deleted transaction today.
- An identical row in two different files is one row: the second file does not add it. This follows from the owner's decision that the position does not count.
- The old code does not know the new keys: started on a converted database, it would import every file and the seed again. The way back is a database backup.
