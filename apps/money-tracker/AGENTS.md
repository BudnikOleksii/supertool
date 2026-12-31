# apps/money-tracker — Next.js tool app

The Money Tracker tool: Next.js 16 App Router, server-first, next-intl with `en` and `uk`. It talks to the API only through the `BackendApi` port (hard rule 2 of the root `AGENTS.md`); the browser reaches the API same-origin through the `/api/*` rewrite in `next.config.ts`. With `output: 'standalone'` that rewrite is compiled at build time, so `API_URL` must be set when the image is built (`ARG API_URL` in `docker/web.Dockerfile`); a value set only at runtime leaves the rewrite on the default.

This file is the single source of agent instructions for the app. The managed blocks that `next dev` would write into it are switched off in `next.config.ts` (`agentRules: false`, `experimental.agentUpgrade: false`); the pointer to the bundled Next.js docs below is kept by hand instead.

## Next.js is newer than your training data

Next 16 changed APIs, conventions and file names (`proxy.ts` instead of `middleware.ts`, async request APIs, cache directives). The documentation of the installed version ships inside the package: read the relevant guide in `node_modules/next/dist/docs/` (resolved from this directory; `llms.txt` there is the index) before you use an API you have not used in this repo. Heed deprecation notices.

## Commands

```bash
pnpm --filter @supertool/money-tracker dev          # next dev on :3000 (auth trusts the origins in AUTH_TRUSTED_ORIGINS)
pnpm --filter @supertool/money-tracker build
pnpm --filter @supertool/money-tracker test         # vitest + jsdom, src/**/*.test.{ts,tsx}
pnpm --filter @supertool/money-tracker type-check
```

## Layout

- `src/` holds the route files in `app/[locale]/` with their tests, the entries `proxy.ts` and `i18n/request.ts`, `tool.config.ts` (`ToolConfig`, plain data) and the loading of the messages. No component, hook or server action lives here.
- Every screen lives in `packages/surfaces` ([packages/surfaces/AGENTS.md](../../packages/surfaces/AGENTS.md)): the page awaits the params, sets the locale, calls its page loader, passes the bound actions and renders the screen.
- What a page reads, parses or redirects on before it renders is a loader in `packages/app-shell/src/page-loaders/` (T-152). The app may import only `surfaces`, `app-shell` and `config` (`package-boundaries/layer-direction`), in tests too.
- A user scenario lives in `packages/features` ([packages/features/AGENTS.md](../../packages/features/AGENTS.md)): a screen renders its `ui` entry; the page passes in the action bound in `@supertool/app-shell/src/server-actions/`.
- The app holds no server read of its own: reads are in the `api/` segment of a slice in `packages/features`, or in `packages/entities` when two or more slices use them. `src/i18n/` holds the namespace → file map, the loading of the messages and the entry `request.ts`, which passes the loader to `createRequestConfig` of `packages/app-shell`.
- The document, the providers, the host of the frame, the proxy and the guard are in `packages/app-shell` ([packages/app-shell/AGENTS.md](../../packages/app-shell/AGENTS.md)). `layout.tsx` gets the profile from `loadRootLayout` and passes in the tool config, the addresses of the tools and the footer of the landing page.
- Every page exports ``generateMetadata = preparePageMetadata(`${I18N_NAMESPACE.<ns>}.title`)`` of `packages/app-shell/src/document/`; the layout adds the name of the tool. `page-titles.test.ts` fails on a page without a title of its own in both locales. The screen renders the one `h1`.
- `error.tsx` shows `ErrorScreen` inside the frame when a page throws while it renders, and reports the error (T-151). An error of `layout.tsx` itself is not covered: that needs a `global-error.tsx`, which has no frame, no styles and no messages (T-151 names what starts that work).
- The route map is `@supertool/config/src/routes/routes`; `src/proxy.ts` is the entry of the auth and locale proxy, `createProxy({ publicPathList })` of `packages/app-shell`; only `config.matcher` is written here. The proxy redirects a page request without a session cookie to sign-in, but lets a server action through: the API answers it with `UNAUTHORIZED` and the form keeps its values.
- `next.config.ts` parses `API_URL` itself for the `/api/*` rewrite, with a localhost default (T-48). Code under `src/` never reads `process.env`; see [docs/ai/knowledge/ports.md](../../docs/ai/knowledge/ports.md).
- Sign-in, sign-up, change-password and sign-out go through `usePorts().auth`; `AppDocument` mounts `PortsProvider`. The app never imports better-auth.
- `messages/{en,uk}/<namespace>.json` are the message files; the rules are in `.claude/rules/i18n.md`. A text that Health and Food shows too must be the same there: `pnpm i18n:parity` compares the files with the same name.

## RSC data fetching

- Fetch data in async server components and pass it to client components as props.
- Use an async server wrapper component (for example `TransactionListServer` of `packages/features/src/transactions-list`) that fetches data and renders the matching client component.
- Wrap each server wrapper in its own `<Suspense>` boundary with a skeleton fallback, so the parts stream independently.
- Give `<Suspense>` a `key` derived from the filters or `searchParams`, so the boundary resets when a filter changes (see `packages/features/src/transactions-list/model/build-transactions-suspense-key.ts`).
- `page.tsx` awaits `searchParams` and hands them to its loader, which parses them with a `parse*SearchParams` helper; the screen passes the result to the server wrappers.

## Reads and mutations

- Readers (`api/fetch-*.ts` in `packages/features` and `packages/entities`) start with `import 'server-only'`, not with `'use server'`; server components call them.
- A mutation is an action factory of a slice, bound in `packages/app-shell/src/server-actions/`; the app declares no server action of its own. It returns the discriminated `ActionState` (`@supertool/lib/src/action-state/action-state`).
- Both call the API through `backendApi`: `(await getServerPorts()).backendApi` in a read, `(await createServerPorts()).backendApi` in the binding of a server action. A method resolves with data or throws `AppError`.
- A mutation catches with `toActionState(error)` (`@supertool/lib/src/action-state/to-action-state`).
- A read catches with `toReadFailure(error, locale)` (`@supertool/lib/src/i18n-navigation/to-read-failure`) and returns `{ status: 'success', … } | { status: 'error' }`: 401 redirects to sign-in, and a failure is never returned as an empty list or as "not found". Handle `NOT_FOUND` before it, as in `packages/features/src/transaction-form/api/fetch-transaction.ts`. A read that two or more slices use lives in `packages/entities` and takes the port as a parameter: [packages/entities/AGENTS.md](../../packages/entities/AGENTS.md).
- A mutation surface renders the error code with `ActionErrorMessage` (`@supertool/entities/src/session/ui/ActionErrorMessage`). It shows an expired session with a link to sign-in (T-113), so no namespace has an `UNAUTHORIZED` text.
- Tests of a slice or a loader answer the port with `createFakeServerPorts` from `@supertool/port-fakes`; they never mock the generated SDK. A test here may not import the fakes: it renders the page with its real loader and answers `fetch`, the edge of the app (`failed-reads.test.tsx`).
- After a mutation, rely on `revalidatePath` to refresh data. Do NOT duplicate server-fetched data in client state.
- Forms use react-hook-form + zod and submit the server action through `useActionState`, never the deprecated `useFormState`. The example to follow is `packages/features/src/categories-manage/ui/category-form/use-category-form.ts`.

## State

- Filter, pagination and period state lives in the URL `searchParams`. Update it with `router.replace` to trigger a server re-render.
- Client hooks manage UI state only (a dialog being open, the entity being edited), never list data that comes from the server.

## Routing

- NEVER write a route path literal (`'/sign-in'`, `'/'`, …). Paths live in the `ROUTES` `as const` map in `@supertool/config/src/routes/routes`; reference `ROUTES.signIn` and the path helpers next to it everywhere: pages, `proxy.ts`, redirects, and `Link` / `UnderlineLink` hrefs.
- A change to `createProxy()`, `proxy.ts`, a layout `redirect()` or locale routing is checked in the running app (sign-up, sign-in in both locales) before it is called done: redirect loops pass every static gate. Never write Next's internal `x-middleware-*` headers by hand (it broke next-intl's locale resolution); forward a request header with `NextResponse.next({ request: { headers } })`. Do not redirect on locale in a shared layout: the saved locale is applied once at sign-in success with a hard navigation (`globalThis.location.assign`).
- Locale-aware navigation (`Link`, `redirect`, `usePathname`, `useRouter` from `@supertool/lib/src/i18n-navigation/navigation`) is described in `.claude/rules/next-navigation.md`, because it also binds `packages/widgets`, `packages/features` and `packages/surfaces`.

## Further reading

- Tests: [docs/ai/knowledge/testing.md](../../docs/ai/knowledge/testing.md).
- Visual QA for anything a user can see: [docs/ai/knowledge/visual-qa.md](../../docs/ai/knowledge/visual-qa.md).
- Where new frontend code goes: `docs/architecture/target-architecture.md` §16.
