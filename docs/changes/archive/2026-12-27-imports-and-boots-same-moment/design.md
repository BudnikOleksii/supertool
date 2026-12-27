# Design

## 1. One transaction and one lock per user, for the import and the boot seed

`seedTransactions` takes the `Database`, opens the transaction itself, takes the lock of the user and then does its work. `runImport` only calls it with `this.db`. So the boot seed also becomes one transaction, and an import of the operator and a boot seed of a second process wait for each other too.

- The lock is `pg_advisory_xact_lock(hashtextextended('transaction-import:' || <userId>, 0))`. It ends with the transaction, also when the process dies.
- The lock comes **before** `selectImportKeySet`. The isolation level stays `read committed`, so the reads after the lock see what the other import committed, and its rows count as known.
- The report is logged after the commit. Today the line "Seed import complete" is written before it, so a commit that fails leaves a wrong report.

A sorted insert order, the other way of the card, was not taken: it needs the same order in both category levels and in the transactions, and nothing would check that later code keeps it.

## 2. Waiting must not end in a timeout

The main pool has `statement_timeout` and `query_timeout` of 5 s, and both count the time that a statement waits for a lock. A plain `pg_advisory_xact_lock` would turn an import that waits longer into a 500 again. Therefore:

1. In the transaction: `SET LOCAL lock_timeout = '1s'`, then the lock, then `SET LOCAL lock_timeout TO DEFAULT`. Nothing in the API sets the value per session, so the default is the value from before.
2. When the statement of the lock (and only this one) fails with `55P03`, roll back, give the connection back to the pool and start again. There is no limit of attempts: the holder is a running transaction, and its end frees the lock.

A `55P03` or any other error after the lock is taken is a real error and is never retried. Because each attempt gives its connection back, a queue of imports of one user does not hold the pool for longer than a second at a time.

Limit: the pool has 10 connections and waits 2 s for a free one. Dozens of imports of one user at once can still use it up. That is accepted for a local tool.

## 3. Two starts

Two starts already collide before the seed. `migrate` of drizzle-orm takes no lock: on an empty database both create the schema `drizzle`, and with a pending migration both apply it. So behaviour 4 needs a lock around the migrations as well, although the story names only `seeds/`.

- New `src/database/run-with-start-lock.ts`: it runs a callback while one connection of its own holds the session lock `pg_advisory_lock(hashtextextended('api-start', 0))`, and closes that connection in `finally`. The connections of a start have no `statement_timeout`, so the second start waits as long as it needs. When the first process dies, Postgres frees the lock.
- `runMigrations` and `runSeed` each run inside it, one after the other and never nested: the lock belongs to a session, so a nested call would wait for itself. In this way `db:seed` is covered too.
- `runSeed` holds the start lock and then takes the lock of the user. Nothing takes them in the other order.

A transaction around `signUpEmail` is not possible from outside: better-auth writes through its own pool.

## 4. What an interrupted start leaves

better-auth writes the user, then the credential account, then a session, each with its own commit (the drizzle adapter has transactions off by default). A start can stop:

| After | State | Repair by the next start |
|---|---|---|
| the user | nobody can sign in as the operator | today: none. New: create the credential account with `SEED_OPERATOR_PASSWORD` |
| the account | role, currency or onboarding missing | exists already in `seedOperator` |
| some categories or rows | committed by the old code | the next run adds the rest |

The credential account is created through the better-auth context (`password.hash`, `internalAdapter.linkAccount`, with the fields that sign-up uses), and only when the operator has none: a password that the operator changed is never replaced. The transactions of better-auth stay off, because switching them on would change every sign-up.

With section 1, an interrupted seed leaves no categories and rows any more, so the next run does all the work and its report counts all of it.
