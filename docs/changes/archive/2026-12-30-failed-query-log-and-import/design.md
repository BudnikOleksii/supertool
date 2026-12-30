# Design

The facts below were read in the installed versions (`drizzle-orm` 0.45.4, `better-auth` 1.7.31, `better-call` 1.4.6, `pino` 10.4.0, `pino-http` 11.0.0). The options of "One place for every line" were tried with `pino`, `pino-http` and Express. Check them again when a version changed.

## Where the values are

- `DrizzleQueryError`: `message` is `Failed query: <query>\nparams: <values>`, `stack` starts with this message, and `params` is an own property.
- Its cause, the `DatabaseError` of `pg`: `detail` (`Key (…)=(…)`, `Failing row contains (…)`) and `where` hold values. `message` holds one for the class 22 (data exception), always in double quotes: `invalid input syntax for type numeric: "…"`, `value "…" is out of range for type integer`.
- An error around it: the `APIError` of a failed session lookup has the `DrizzleQueryError` as its cause, and pino joins the messages and the stacks of all causes.

## One function for the error

`apps/api/src/shared/errors/build-loggable-error.ts` builds a copy without values and does not change its input:

- `DrizzleQueryError`: the message is built again from `query`, with `params: [Redacted]`; `params` is left out.
- `DatabaseError`: an allow-list of fields (`code`, `severity`, `schema`, `table`, `column`, `dataType`, `constraint`, `routine`), not a deny-list. For the class 22 everything from the first to the last double quote of the message becomes `[Redacted]`. Other classes quote names of tables and constraints, which stay.
- `stack`: the old message in it is replaced by the new one. When the old message is not found in the stack, the stack is left out: a value can look like a stack line, so filtering lines is not safe.
- Any other error: as pino writes it today, with this function applied to `cause`, `errors` and every field that is an error, also inside a list or a plain object at any depth (`HttpException` keeps its cause in `options`). A list and a plain object are copied, never changed. It handles circular causes, lists and objects.
- A text (a message, a stack or a plain string) that holds `Failed query: ` and then `\nparams: ` is cut after `params: ` and gets `[Redacted]`. better-auth logs only `error.message` for some errors, so the structure is lost there.

## One place for every line

`buildLoggerOptions` holds all of this, so a new log call gets it without doing anything. An `err` serializer alone is not enough: when a call has no text, `pino` copies the raw `error.message` into `msg`, outside the serializer.

- Serializer `err`: the function above.
- `hooks.logMethod`: when the first argument is an error, or an object with an error as `err`, and there is no text (missing or `undefined`), it adds the message of the value-free copy as the text. Then `pino` does not copy the raw one. It passes the call on with `method.apply(this, …)`.
- Serializer `msg`: the text rule above on the finished text, so also on an interpolated value.
- Serializers `req` and `url`: see "The search text".

Limits: a message of the class 22 that is logged as a plain text, without its error, cannot be recognised, and an error under another key than `err` does not reach the serializer. `drizzle` wraps the error of a query, so the text that better-auth passes on starts with `Failed query: `. The rule in `apps/api/AGENTS.md` forbids both forms for new code.

`pino-http` wraps a custom serializer and passes the result of the standard one: read the original error from its `raw`. The same serializer in a plain `pino` gets the error itself. `getLoggableError` of the recurring transactions goes away: it leaves out the stack and the query, and it logs a class 22 message as it is.

## better-auth

Two outputs, and both write the raw error:

1. Its logger. `logger.log` in `auth.ts` writes to a `pino` built with `buildLoggerOptions`, so the serializers and the hook apply. `list-sessions` passes only the error, as the first argument: the logger then writes it as `err` with the fixed text `better-auth error`. A text is written as `msg` and goes through the text rule; the first error among the other arguments is `err`.
2. `better-call` calls `onError` and then `console.error('# SERVER_ERROR: ', error)` for every error that is no `APIError`. No option of better-auth turns this off without a change of the answer: `onAPIError.throw` would send the error to the filter of Nest, and the empty body of the 500 would become the error envelope.

So `onAPIError.onError` gets the error first, logs it (an `APIError` only with the status 500, as the default does), and then overwrites the values **in the same object**, its causes included, because `better-call` prints this object right after. The copy of `build-loggable-error.ts` says what stays. After its own line is written, the hook also puts `request: { method, path }` from the request context below on the object as an own field: `console.error` prints own fields, so the output `# SERVER_ERROR` names the request too. This is the only place that changes an error, and nothing reads it afterwards but `console.error`.

The logger of better-auth does not know the request, so every line about a failed query would miss it (B1, C2). `apps/api/src/auth/auth-request-context.ts` holds one `AsyncLocalStorage` with the method and the path, and one function that runs a callback in it. The auth logger reads it and writes it as `req`. better-auth is called from three places:

- **Its own handler**, for the paths under `/api/v1/auth`. The option `middleware` of `AuthModule.forRoot` wraps this handler only, and runs it in the context.
- **`AuthGuard`**, for every protected endpoint. It calls `auth.api.getSession` directly, so `middleware` never sees it. When the query fails, better-auth writes its own line and throws, and `GlobalExceptionFilter` writes the second line. The guard runs `getSession`, and nothing else, in the context.
- **The seed**, which calls `auth.api.signUpEmail` without a request. There is no context, and the line is written without `req`.

The context takes the path from `originalUrl` and cuts the query string: the query of a link of better-auth can hold a token, and the one of a list request can hold `search`.

## The search text

The owner decided (C1) that no logged URL holds the value of `search`, for every request. One pure function in `apps/api/src/app/` takes a URL and replaces the value of each parameter `search` with `[Redacted]`. It splits the query at `&` and changes only the matching parts, so the rest stays byte for byte. It compares the decoded name (`%73earch`), takes `search[]` and `search[…]` too, replaces every repeated one, and compares the raw name when the decoding fails. Building the URL again with `URLSearchParams` would change the encoding of the other parameters.

The value is in four places of a line, and each one is covered in `buildLoggerOptions`:

- `req.url`: the `req` serializer, with the function.
- `req.query`: Express has parsed it, so `pino-http` writes `query` next to `url`. The `req` serializer writes a copy with `[Redacted]` for the same names. It never changes `req.query`, because the handler of the request reads it.
- `req.headers.referer`: the page of the transaction list has `search` in its own URL, and a browser request through the rewrite of Next.js can send it. The same function, on a copy of the headers. The `redact` paths still apply after the serializer.
- `url` at the top of the line `Unhandled exception`, which `GlobalExceptionFilter` writes: a serializer for the key `url`. So the filter needs no change, and another line with a `url` is covered too.

`pino-http` gives the `req` serializer the result of the standard one. The lines of better-auth give it only a method and a path, so it accepts an object without `url`, `query` and `headers`.

## A start that fails

`main.ts`, `seed.ts` and `count-wrong-links.ts` write `error.message` to the error output. For a failed query this is the text with all values, and without the reason. They write the value-free messages of the error and its causes, with the database code, through one shared function next to the one above.

## The import

`seedTransactions` throws one typed error, `ImportCategoryMissingError`, for the four ways a category can go away: the parent is not found, the category of a row is not resolved, and the foreign key error `23503` of either constraint that points to `transaction_categories`. The constraint is compared by name, because the `23503` of a deleted user is another case and stays as it is. `TransactionsImportService` turns the typed error into the `ConflictException` that `buildPreviewCheck` throws already, so the code and the text have one home, and the seed keeps a plain error.

Not chosen: a lock on the categories (`FOR KEY SHARE`) from the moment they are read. It narrows the window but does not close it, and it makes a delete wait for a long import.
