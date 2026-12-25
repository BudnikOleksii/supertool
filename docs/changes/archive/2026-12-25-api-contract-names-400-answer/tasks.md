# Tasks

Story: #299

Files that change:

- `apps/api/src/app/openapi.spec.ts` (new)
- `apps/api/src/modules/transaction-categories/transaction-categories.controller.ts`
- `packages/shared/core/src/api-contract/types.gen.ts` (generated, never by hand)
- `apps/api/AGENTS.md`, `docs/specs/categories/spec.md`, and this folder

Proof of each behaviour:

| Behaviour | Test | On `main` |
| --- | --- | --- |
| B1 | 1.1, `apps/api/src/app/openapi.spec.ts` | fails: the three category endpoints have no 400 |
| B2, for the endpoints of today | 1.2, same file | fails and names the same three endpoints |
| B2, a new endpoint is noticed | 1.3, same file, on a fixture controller | passes: it tests the check itself, not the API |

A trial run of the check on `main` found exactly the three endpoints of B1. The other 14 endpoints with a body or a query list 400 with `ErrorResponseDto`.

The delta holds B1 only. B2 is a rule for whoever adds an endpoint, and no capability covers it: its home is the test and a line in `apps/api/AGENTS.md`.

## 1. The test of the document

The spec builds the document with `buildOpenApiDocument` from an app made with `Test.createTestingModule`, `createNestApplication` and `configureAppRouting`, as in `health.client.spec.ts`. It needs no `listen`, no database and no Docker. Boot `AppModule` once for the file and close it in `afterAll`: the better-auth pool is a module singleton, so closing a second `AppModule` rejects.

The check is one function in the spec file. It takes the document and returns the `METHOD /path` of every operation that validates and does not answer 400 with the error body:

- An operation validates when it has a `requestBody` or a parameter with `in: 'query'`. A path parameter alone does not count: no pipe checks it.
- The 400 is there when the schema of its `application/json` content is the `$ref` to `ErrorResponseDto`. Read that one media type and do not compare the whole `content`: `GET /transactions/export` also lists `text/csv`.

- [x] 1.1 Test (B1, scenario "The validation answer is in the contract"): `post` of `/api/v1/transaction-categories`, and `patch` and `delete` of `/api/v1/transaction-categories/{id}`, list 400 with `ErrorResponseDto`.
- [x] 1.2 Test (B2): the check on the document of `AppModule` returns an empty list, so that a failure prints the missing endpoints. In the same test or next to it, assert that the operations it treats as validating contain `POST /api/v1/transactions` (JSON body), `POST /api/v1/transactions/import` (file) and `GET /api/v1/analytics/summary` (query), so that an empty list cannot come from a check that finds nothing.
- [x] 1.3 Test (B2): the check on the document of a small module with a fixture controller. It reports an endpoint with a body and no 400, one with a query and no 400, and one with a bare `@ApiBadRequestResponse()` without a type. It does not report an endpoint with a body and the typed 400, nor one with only a path parameter.
- [x] 1.4 Run the file on the unchanged controller. 1.1 and 1.2 fail, and 1.2 names the three endpoints. Keep the output for the PR body.

## 2. The contract

- [x] 2.1 Add `@ApiBadRequestResponse({ type: ErrorResponseDto })` to `create`, `update` and `remove` in `transaction-categories.controller.ts`. If 1.2 names any other endpoint by then, fix it here too and list it in the PR body.
- [x] 2.2 `pnpm generate:client` (without a `.env`: `pnpm gates build --filter=@supertool/api`, then `pnpm --filter @supertool/adapter-backend-api generate:client`). Expected diff: the line `400: ErrorResponseDto;` in `TransactionCategoriesCreateErrors`, `TransactionCategoriesUpdateErrors` and `TransactionCategoriesRemoveErrors` of `types.gen.ts`, and nothing else. Any other difference is a finding to explain. `apps/api/openapi.json` is git-ignored.
- [x] 2.3 `apps/api/test/integration/transaction-categories.integration.spec.ts` passes and has no diff to `main`: no answer of the API changes.

## 3. Docs and archive

- [x] 3.1 `apps/api/AGENTS.md`, "HTTP contract": an endpoint with a `@Body()`, `@Query()` or uploaded file has `@ApiBadRequestResponse({ type: ErrorResponseDto })`, and `src/app/openapi.spec.ts` fails without it when the input is in the document the test builds. Say what the test does not see, because Nest leaves it out of that document: an uploaded file, a named `@Body('x')`, and a body typed as a plain `object` or imported with `import type`, each unless an `@ApiBody` describes it; and a query typed as a plain `object` or imported with `import type`. `pnpm ai:check` stays green.
- [x] 3.2 Append the requirement of the delta to `docs/specs/categories/spec.md`.
- [x] 3.3 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-api-contract-names-400-answer/`.

## 4. Gates and PR body

- [x] 4.1 `pnpm turbo run test --filter=@supertool/api --force`
- [x] 4.2 `pnpm gates` is green on the last commit of the branch.
- [x] 4.3 PR body notes: the output of 1.4, that no endpoint outside B1 was missing the answer (or the list of those that were), the drift class `additive-only` when the diff is the one of 2.2, and `Knowledge delta:` with `apps/api/AGENTS.md`.
