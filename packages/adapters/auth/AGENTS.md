# packages/adapters/auth — `@supertool/adapter-auth`

The adapter of the auth ports (architecture doc §5): `AuthGateway` in the browser, `ServerSession` on the server and `checkHasSessionCookie` in the proxy. It is the only frontend package that imports better-auth (`adapter-boundaries/auth-sdk`) and the only one that knows the prefix of its cookies. It depends on `@supertool/core` and better-auth only; only `@supertool/app-shell` depends on it. Source package: no build, no `exports` map, no barrel file. A PR that touches it needs a human (T-22).

## Commands

```bash
pnpm turbo run test --filter=@supertool/adapter-auth --force    # vitest + jsdom, a stub fetch
pnpm --filter @supertool/adapter-auth type-check
pnpm --filter @supertool/adapter-auth lint
```

## Layout

One file per runtime. They never import each other, so that no runtime bundles the code of another one.

- `src/create-auth-gateway.ts` (browser): `createAuthGateway({ errorReporter }): AuthGateway` over the better-auth React client.
- `src/create-server-session.ts` (server): `createServerSession({ cookieStore }): ServerSession`. The composition root passes the store of `cookies()`; this package never imports `next/headers`.
- `src/check-has-session-cookie.ts` (proxy): `checkHasSessionCookie(request)` over `getSessionCookie` of better-auth. It only looks for the cookie; the API validates the session.

## Facts that are not obvious

- **Codes of `AuthResult`.** The code of better-auth goes through as it is. HTTP 429 is always `TOO_MANY_REQUESTS`, because the rate limit of better-auth answers without a code. A failure without a code, and a request that got no answer, is `UNKNOWN`. The message for a code is chosen next to the auth forms, in `get-auth-error-message-key.ts`.
- **What is reported.** A rejected request goes to the `ErrorReporter` with `{ scope: 'auth', operation }`. The input of a call is never part of a report. An error answer of sign-in, sign-up and change-password is returned, not reported.
- `signOut` never rejects: every failure is reported, and the caller goes on to the sign-in page.
- **Deleting a cookie.** Browsers ignore the deletion of a `__Secure-` or `__Host-` cookie without `Secure`; `__Host-` also needs `Path=/` and no `Domain`. A cookie without such a prefix is deleted without `Secure`, because the local runtime is plain HTTP.
- The base path `/api/v1/auth` and the additional user fields have to match `apps/api/src/auth/auth.ts`. The API checks `locale` itself: a value that is not a supported language is ignored.
