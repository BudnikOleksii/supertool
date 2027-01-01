# packages/app-shell — `@supertool/app-shell`

What every tool app needs around its screens: the composition roots that build the port containers (architecture doc §5), the providers, the document, the host of the frame, the proxy, the request config of next-intl, the route guards and the page loaders. It renders no screen and never imports `surfaces`. It is the only package that depends on an adapter, and it imports adapters only in `src/composition/` (`package-boundaries/adapter-isolation`). Source package: no build, no `exports` map, no barrel file.

## Commands

```bash
pnpm turbo run test --filter=@supertool/app-shell --force    # vitest + jsdom
pnpm --filter @supertool/app-shell type-check
pnpm --filter @supertool/app-shell lint
```

## Layout

- `src/composition/create-server-ports.ts`: `createServerPorts(): Promise<ServerPorts>` builds a new container on every call. Server actions and route handlers call it. The only file of this package that imports `next/headers`: it reads the cookies once and gives them to `session` (the store) and to `backendApi` (the header).
- `src/composition/create-error-reporter.ts`: `createErrorReporter()` builds the reporter alone. It reads no environment and has no `server-only` marker, because it may run in every runtime.
- `src/composition/get-server-ports.ts`: `getServerPorts` is `createServerPorts` in React `cache()`: one container per request during a server render. Outside a render React does not memoize, so it builds a new container there too.
- `src/composition/create-client-ports.ts`: `createClientPorts(): ClientPorts`, called by `PortsProvider` only.
- `src/composition/create-proxy-ports.ts`: `createProxyPorts(): ProxyPorts`, called by `createProxy()` only.
- `src/providers/PortsProvider.tsx` (`'use client'`): the value of the context that `usePorts()` reads. `src/providers/AppProviders.tsx`: the provider tree, next-intl → theme → ports. A server component: only there does `NextIntlClientProvider` take the locale and the messages from the request config by itself.
- `src/document/AppDocument.tsx`: `<html>`, `<body>`, the font, the global styles and the providers. The root layout of the app renders it around the frame. The font is Montserrat, from `next/font/google`. `subsets` only selects the files that are preloaded: the build downloads every subset, and the browser loads the others when a page needs them (₴ is one). The family is named in two more places that change with it: `packages/shared/ui/src/styles/tokens/fonts.scss` and `apps/storybook/.storybook/preview.ts`.
- `src/document/prepare-page-metadata.ts`: `preparePageMetadata(titleKey)` for a page and `prepareToolMetadata(nameKey)` for the root layout, which adds the name of the tool to the title of every page.
- `src/error-report/use-render-error-report.ts` (`'use client'`): `useRenderErrorReport(error)`, called by `error.tsx` of the app. It reports through `usePorts().errorReporter`, with the digest that finds the same error in the log of the server (T-151).
- `src/frame/tool-config.ts`: `ToolConfig`, the type of `tool.config.ts` of an app: the name, the navigation, and whether the tool has an onboarding.
- `src/frame/AppFrame.tsx`: the server half of the frame. It takes the `profile` and passes on only what the browser needs: whether somebody is signed in, the name (in a tool with an onboarding only once that is finished), the list of tools with their addresses and the open one marked, and the footer of the landing page for a visitor only.
- `src/frame/AppShellSection.tsx` (`'use client'`): the host of `AppShell` of `@supertool/widgets`: the sign-out, the settings, saving the language, and the footer on the path `/` only (T-150).
- `src/proxy/create-proxy.ts`: `createProxy({ publicPathList })` returns the auth and locale proxy. The list holds the pages a visitor may open besides sign-in and sign-up: the landing page, or nothing. The `proxy.ts` of an app exports the result, and keeps `config.matcher`, which Next.js reads by static analysis.
- `src/guards/require-profile.ts`: `requireProfile` returns the profile or redirects to sign-in, for a tool without an onboarding.
- `src/guards/require-onboarded-profile.ts`: `requireOnboardedProfile({ backendApi, locale })` returns the profile, or redirects to sign-in or to the onboarding. A page loader calls it before it reads anything else.
- `src/page-loaders/load-<page>-page.ts` (and `load-root-layout.ts`): what a page reads, parses or redirects on before it renders (T-152), one loader per route that needs it. See "Page loaders".
- `src/server-actions/<slice>.ts` (`'use server'`): the only place for that directive (T-40). Each export builds the ports with `createServerPorts()` and hands them to the `api` segment of its slice. Today: `bulk-delete.ts`, `categories-manage.ts`, `delete-account.ts`, `diary-manage.ts`, `dishes-manage.ts`, `onboarding.ts`, `profile.ts`, `recipe-delete.ts`, `recipe-form.ts`, `recurring-transaction-form.ts`, `recurring-transaction-manage.ts`, `session.ts`, `transaction-delete.ts`, `transaction-form.ts`, `transactions-export.ts`, `transactions-import.ts`.
- `src/i18n/`: `createRequestConfig(fetchMessages)`, the request config of next-intl, which the `request.ts` of an app exports with its own loader of messages. `createMessagesLoader` builds that loader from the file map and the `import()` of the app, with English as the fallback. It loads the messages of a locale once per process (`withCache` of `core`); a failed load is tried again. An unknown locale is "not found". It uses `createTranslateErrorHandler(errorReporter)` for `onError` and `getTranslationMessageFallback` for `getMessageFallback`.

What depends on the tool comes in from the app: `tool.config.ts`, the public paths, the messages, the footer of the landing page.

## Page loaders

- The order inside a loader: the server ports, the guard, the search params, the reads (independent ones in one `Promise.all`), the redirects, the plain data of the screen.
- The page keeps `params`, `setRequestLocale`, the bound server actions and the screen. `/settings`, `/categories` and `/transactions/import` need only the guard and the ports, so their pages call both themselves and have no loader.
- `app-shell` never imports `surfaces`, so a loader exports its own return type (`<Page>PageData`). The type-check of the page compares it with the props of the screen. A port that the screen forwards to a feature is part of that data.
- A loader makes no decision of its own: the parser, the reader and the rule are in `entities` or `features`.
- Every loader has a test for each of its redirects and for a failed read. `guarded-page-loaders.test.ts` holds what every guarded loader does for a visitor and for a user who has not finished the onboarding: add a new loader of Money Tracker to its list. The pages of Health and Food have their own tests, because they must open before the onboarding is finished. What the user sees after a failed read is tested in the app, with the page and the screen together (`failed-reads.test.tsx`).

Which ports exist and how to get them: [docs/ai/knowledge/ports.md](../../docs/ai/knowledge/ports.md).

## Facts that are not obvious

- The request config runs while `next build` renders pages, where `API_URL` may be missing. Use `createErrorReporter()` there, not `createServerPorts()`.
- `createServerPorts()` asks for the cookies before it reads the environment. While `next build` prerenders, `cookies()` makes Next.js skip the page, so the build needs no `API_URL`; in the other order it would fail.
- `session.clearSessionCookies()` works in a server action or a route handler only: Next.js throws when a render changes a cookie.
- `PortsProvider` builds the client ports when its module loads, so every mount shares them. On the server that is one instance for all requests: a client adapter must not keep data of a user there.
- `create-server-ports.ts` and `get-server-ports.ts` start with `import 'server-only'` (§6, `next-boundaries/server-only-marker`): `next build` fails when a client component pulls one in. Their tests replace the marker with `vi.mock('server-only', () => ({}))`; the `react-server` condition is no option, because next-intl resolves to its server entry under it.
- Turbopack transpiles workspace packages by itself, the ones reached through another package included. An app that starts to use this package adds it to its `dependencies`; it does not need an entry for it or for an adapter in `transpilePackages`.
