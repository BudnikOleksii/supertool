# Refuse `AUTH_RATE_LIMIT_DISABLED=true` in production

## What and why

`AUTH_RATE_LIMIT_DISABLED=true` switches off the brute-force protection of sign-in, sign-up and change-password in every environment, production included, and nothing says so. With this change the API refuses to start with that pair, and the error names the variable and the reason.

The delta is in [`specs/operations/spec.md`](specs/operations/spec.md).

## Source

- Story: [issue #157](https://github.com/BudnikOleksii/supertool/issues/157). The behaviours, the scope and the acceptance criteria are there.
- Origin: item 6 of [`DEBT-03`](../../../modernization/tasks/DEBT-03-concurrency-multi-instance.md); pilot story 8 in [`ws4-sdd.md`](../../../modernization/workstreams/ws4-sdd.md).

## Decisions

- **The check is in the schema only.** `main.ts`, `auth.ts`, `env.module.ts` and `seed.ts` all read the environment through `parseEnv`, so `apps/api/src/auth/auth.ts` does not change. No file of this change is on the `riskyPaths` list of `afk.config.json`.
- **The e2e API runs with `NODE_ENV=development`**, not `test`, as the story prefers: better-auth 1.7.31 skips its origin check under `test` and only there. The web app under test stays on `production`.
- **The other callers of `parseEnv` are not affected.** Vitest sets `NODE_ENV=test` when it is unset, so the integration specs may keep `AUTH_RATE_LIMIT_DISABLED=true`. `emit-openapi` runs without the variable in CI and in the Docker build, and with `false` in the example environment. The seed of the e2e reset uses the same `API_ENVIRONMENT` as the e2e API.

What else changes for the e2e API under `development`, read from the code and the installed packages:

| What | `production` | `development` | Does an e2e spec depend on it? |
|---|---|---|---|
| Swagger UI at `/api/docs` (`main.ts`) | off | on | no, no spec opens it |
| Log level (`app.module.ts`) | `info` | `debug` | no, Playwright ignores the stdout of the API |
| Client IP that better-auth uses when no header gives one | none | `127.0.0.1` | no: the rate limit is off in the suite, and no screen shows the IP of a session |
| better-auth error page (`/api/v1/auth/error`) | redirect | HTML page | no, no spec opens it |
| better-auth logs the cause of a failed sign-up | no | yes | no |
| Express: view cache, and the stack in its fallback error page | cache on, stack hidden | cache off, stack shown | no, the API renders no view and Nest answers the errors |

The cookies stay the same: `BETTER_AUTH_URL` is set, so its scheme decides the `Secure` prefix, not `NODE_ENV`.

## Out of scope

- The limits, the storage of the rate limit, any other environment variable, and a variable that bypasses the refusal.
- `docker/docker-compose.yml`: it passes `false` by default and starts as before. An operator who sets `true` there now gets an API that does not start; that is the purpose of the story.
- The two `.env.example` files: they already hold `false` and have no comment that describes the variable. The description goes to `apps/api/AGENTS.md`.

## Story candidates

- The refusal does not cover a production process that forgets `NODE_ENV`: the schema defaults it to `development` (`apps/api/src/app/env.schema.ts:13`), where `true` is allowed. The Docker image sets `NODE_ENV=production`, so the current runtime is covered.
- An invalid environment ends the API with a raw stack trace instead of the short message that `bootstrap().catch` prints (`apps/api/src/main.ts:36`), because `apps/api/src/auth/auth.ts:22` calls `parseEnv` while `AppModule` is being imported, before `bootstrap` runs. The message is in the trace, so this is only about readability. From reading the code. Risky path if the fix is in `auth.ts`.
