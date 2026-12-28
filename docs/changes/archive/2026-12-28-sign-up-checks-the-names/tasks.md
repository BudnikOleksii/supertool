# Tasks

Story: #352

Write each test before its code, run it, and keep the failure for the PR body. A test marked "guard" is green on `main`: see it fail once with a deliberate break in a scratch worktree (`phase-rules.md`, "Old or broken code").

## Decisions

- **The hook is `databaseHooks.user.create.before`** of better-auth 1.7.31. It runs after better-auth has checked the body, the password and the duplicate email, and before the user, the account and the session are written. An `APIError` thrown there reaches the client with its own status and code. The object `{ data }` it returns is spread over the user, so it can set `lastName` to `null`. Observed on 2026-12-28 with the installed version and its memory adapter: 400 with no user, account, session or cookie. The integration tests have to show the same on Postgres.
- **Not `hooks.before`:** better-auth merges its answer into the request with `defu`, which skips `null`. A last name of spaces would keep its spaces. **Not `additionalFields.*.validator`:** it does not see `name`, and it would also change `POST /auth/update-user` and the operator.
- **The same limits as `PATCH /users/me`:** trim with `trimValue`, then `minLength` and `maxLength` of class-validator with `NAME_MIN_LENGTH` and `NAME_MAX_LENGTH`, then `checkIsNulFree`. Do not compare `value.length`: class-validator counts an emoji as one character, `length` as two. A value that is not a text is refused; a last name that is `null`, missing or empty after the trim is stored as `NULL`.
- **The answer** is 400 with the code `VALIDATION_ERROR` and a message that names the field, in the error shape of better-auth (`{ code, message }`). A missing first name keeps the answer of better-auth, 400 `MISSING_FIELD`.
- **`name` is composed by the server** with `composeFullName(firstName, lastName)`, as `PATCH /users/me` does, and the value of the request is not stored. Otherwise a direct call could still store a text of any length there. The form sends the same composed text, so nothing changes for it. The request must still hold `name`, because better-auth requires it. The PR body says this.
- **The rule is for HTTP requests.** `seedOperator` calls `auth.api.signUpEmail` in the process, where the hook gets a context without `request`; the hook then changes nothing. So a long or blank `SEED_OPERATOR_NAME` still starts the API, and the operator keeps the configured name (behaviour 4).

Files that change:

- `apps/api/src/auth/auth.ts`, and a new `apps/api/src/auth/prepare-sign-up-names.ts` with its spec: a pure function that takes the names and returns the trimmed names with the composed `name`, or the message of the first broken rule
- a new `apps/api/test/integration/sign-up-names.integration.spec.ts`
- `apps/api/test/integration/users-profile.integration.spec.ts` (step 2.5)
- `apps/api/AGENTS.md`, `docs/modernization/tasks/DEBT-04-api-robustness-tests.md`, `docs/specs/auth/spec.md`, and this folder

No DTO, no migration and nothing generated changes. `update-user.dto.ts` stays as it is.

## Proof of each behaviour

`names` is `apps/api/test/integration/sign-up-names.integration.spec.ts`.

| Behaviour | Proof | Steps |
|---|---|---|
| B1 | `names`; `apps/api/src/auth/prepare-sign-up-names.spec.ts` | 1.1, 2.1 |
| B2 | `names`, which reads `users`, `accounts` and `sessions` after each rejected call | 2.2 |
| B3 | `names`, the same names sent to sign-up and to `PATCH /users/me` | 2.3 |
| B4, form | `apps/e2e/src/specs/auth.spec.ts` in the e2e job of `CI`, unchanged, guard; `packages/features/src/auth/ui/SignUpForm.test.tsx`, unchanged | 4.2 |
| B4, operator | `names`, guard; `apps/api/test/integration/seed.integration.spec.ts`, unchanged | 2.4 |

## 1. The rule

- [x] 1.1 `prepare-sign-up-names.spec.ts`: trims both names and composes `name`; a last name that is missing, `null`, empty or only spaces becomes `null`; accepts 100 characters with spaces around them and 100 emojis; refuses 101 characters, U+0000 and a value that is not a text in either name, and a first name that is `null`, empty or only spaces. Each message names the field; the one for U+0000 comes from `formatNulFreeMessage`. Build the lengths from `NAME_MAX_LENGTH`.
- [x] 1.2 Write the function.

## 2. Sign-up over HTTP

Build the file like `sign-up-locale.integration.spec.ts` (one container, the real `AppModule`), with a pool of its own to read the tables. Write 2.1 to 2.3 before 2.6.

- [x] 2.1 B1: `"  Ann "` and `" Smith  "` answer 200, and the row in `users` holds `Ann`, `Smith` and the display name `Ann Smith`. A last name of spaces is stored as `NULL`. A `name` in the request that differs from the names, or is longer than both limits, is not stored.
- [x] 2.2 B2, one case each: first name missing (guard: better-auth refuses it today), `null`, empty, only spaces, 101 characters, with U+0000, a number; last name of 101 characters, with U+0000, a number. Each answers 400 with `VALIDATION_ERROR` (missing: `MISSING_FIELD`) and sets no session cookie. No user has the email, and the row counts of `users`, `accounts` and `sessions` are the same as before the call.
- [x] 2.3 B3: one table of names, for the first and for the last name. Each is sent to sign-up with a new email, and to `PATCH /users/me` of an existing user. Both accept it and store the same `first_name`, `last_name` and `name`, or both answer 400. The table has 100 and 101 characters, 100 with spaces around them, 100 and 101 emojis, an empty text, only spaces, `null`, U+0000, U+0001, spaces inside the name, and a number. A missing field is not in it: for `PATCH` it means "leave as it is".
- [x] 2.4 B4, guard: `seedOperator` with a `SEED_OPERATOR_NAME` of one word of 101 characters, and with one that has two spaces between its words, creates the operator, and `name` is stored as configured. It fails when the hook does not look at the request.
- [x] 2.5 `users-profile.integration.spec.ts`, "composes a clean display name over a stored last name with whitespace around it": sign-up can no longer store `" Smith"`, so write it to the row directly. The assertions stay.
- [x] 2.6 Add the hook to `auth.ts`. It acts only when its context has a `request`. All of section 2 passes.

## 3. Docs and archive

- [x] 3.1 `DEBT-04`, row 21: what was done, with #352.
- [x] 3.2 `apps/api/AGENTS.md`: a user is created through the hook in `src/auth/auth.ts`, which applies the name rules of `UpdateUserDto` to HTTP sign-ups only; a change of one changes the other, and `sign-up-names.integration.spec.ts` compares them.
- [x] 3.3 Apply the delta to `docs/specs/auth/spec.md` and move this folder to `docs/changes/archive/<YYYY-MM-DD>-sign-up-checks-the-names/`.

## 4. Gates and PR body

- [x] 4.1 `pnpm turbo run test --filter=@supertool/api --force`, run as `pnpm gates test --filter=@supertool/api`, which sets the environment.
- [x] 4.2 `pnpm gates` is green on the last commit of the branch.
- [x] 4.3 Hand over for the PR body, in the report of the phase: the hook, the version of better-auth and what was observed on Postgres; the decision about `name`; how each new test was seen to fail, and why that was the right reason; a true `Knowledge delta:` line. The PR needs the label `approved` of the owner.
