# Design

The facts below were read in the installed versions (`drizzle-orm` 0.45.4, `better-auth` 1.7.31, `better-call` 1.4.6, `pino-http` 11.0.0). Check them again when a version changed.

## Where the values are

- `DrizzleQueryError`: `message` is `Failed query: <query>\nparams: <values>`, `stack` starts with this message, and `params` is an own property.
- Its cause, the `DatabaseError` of `pg`: `detail` (`Key (…)=(…)`, `Failing row contains (…)`) and `where` hold values. `message` holds one for the class 22 (data exception), always in double quotes: `invalid input syntax for type numeric: "…"`, `value "…" is out of range for type integer`.
- An error around it: the `APIError` of a failed session lookup has the `DrizzleQueryError` as its cause, and pino joins the messages and the stacks of all causes.

## One function, used by every output

`apps/api/src/shared/errors/build-loggable-error.ts` builds a copy without values and does not change its input:

- `DrizzleQueryError`: the message is built again from `query`, with `params: [Redacted]`; `params` is left out.
- `DatabaseError`: an allow-list of fields (`code`, `severity`, `schema`, `table`, `column`, `dataType`, `constraint`, `routine`), not a deny-list. For the class 22 everything from the first to the last double quote of the message becomes `[Redacted]`. Other classes quote names of tables and constraints, which stay.
- `stack`: the old message in it is replaced by the new one. When the old message is not found in the stack, the stack is left out: a value can look like a stack line, so filtering lines is not safe.
- Any other error: as pino writes it today, with this function applied to `cause`, `errors` and every field that is an error. It handles a circular cause.
- A text (a message, a stack or a plain string) that holds `Failed query: ` and then `\nparams: ` is cut after `params: ` and gets `[Redacted]`. better-auth logs only `error.message` for some errors, so the structure is lost there.

It is the `err` serializer in `buildLoggerOptions`, so a new log call cannot forget it. `pino-http` wraps a custom serializer and passes the result of the standard one: read the original error from its `raw`. The same serializer in a plain `pino` gets the error itself. `getLoggableError` of the recurring transactions goes away: it leaves out the stack and the query, and it logs a class 22 message as it is.

## better-auth

Two outputs, and both write the raw error:

1. Its logger. `logger.log` in `auth.ts` writes to a `pino` built with `buildLoggerOptions`, so the serializer applies. The first argument can be an error instead of a text (`list-sessions`).
2. `better-call` calls `onError` and then `console.error('# SERVER_ERROR: ', error)` for every error that is no `APIError`. No option of better-auth turns this off without a change of the answer: `onAPIError.throw` would send the error to the filter of Nest, and the empty body of the 500 would become the error envelope.

So `onAPIError.onError` gets the error first, logs it (an `APIError` only with the status 500, as the default does), and then overwrites the values **in the same object**, its causes included, because `better-call` prints this object right after. The copy of `build-loggable-error.ts` says what stays. This is the only place that changes an error, and nothing reads it afterwards but `console.error`.

better-auth answers before the request logger runs, so its lines have no `req`. The option `middleware` of `AuthModule.forRoot` wraps its handler: it runs the handler in an `AsyncLocalStorage` with the method and the path. Only the path, without the query string: the query of a link of better-auth can hold a token.

## A start that fails

`main.ts`, `seed.ts` and `count-wrong-links.ts` write `error.message` to the error output. For a failed query this is the text with all values, and without the reason. They write the value-free messages of the error and its causes, with the database code, through one shared function next to the one above.

## The import

`seedTransactions` throws one typed error, `ImportCategoryMissingError`, for the four ways a category can go away: the parent is not found, the category of a row is not resolved, and the foreign key error `23503` of either constraint that points to `transaction_categories`. The constraint is compared by name, because the `23503` of a deleted user is another case and stays as it is. `TransactionsImportService` turns the typed error into the `ConflictException` that `buildPreviewCheck` throws already, so the code and the text have one home, and the seed keeps a plain error.

Not chosen: a lock on the categories (`FOR KEY SHARE`) from the moment they are read. It narrows the window but does not close it, and it makes a delete wait for a long import.
