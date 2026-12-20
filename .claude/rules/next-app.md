---
paths:
  - apps/money-tracker/src/**
---

# Next.js app (`apps/money-tracker`)

The generated-client contract is hard rule 2 in the root `CLAUDE.md`.

## RSC data fetching

- Fetch data in async server components, pass to client components as props
- Use async server wrapper components (e.g., `TransactionListServer`) that fetch data and render the corresponding client component
- Wrap each server wrapper in its own `<Suspense>` boundary with a skeleton fallback for independent streaming
- Use a `key` prop on `<Suspense>` derived from filters/searchParams to reset boundaries on filter changes
- Extract Suspense fallback JSX into module-level constants (the `jsx-no-jsx-as-prop` lint rule rejects inline JSX props)
- Read `searchParams` in `page.tsx` (server), parse with a `parse*SearchParams` helper, pass to server wrappers

## Reads and mutations (`src/actions/`)

- Read functions (`fetch-*.ts`) are plain async functions (no `'use server'`), importable by server components.
- Mutation functions (`create*`, `update*`, `delete*`, …) are server actions (`'use server'`) returning the discriminated `ActionState` (`packages/next-shared/src/types/action-state.ts`).
- Both call the generated `*ApiService` classes with a per-request client: `createServerApiClient({ cookieHeader })` from `packages/next-shared/src/client/create-server-api-client.ts`, where `cookieHeader` comes from `await cookies()`.
- After mutations, rely on `revalidatePath` for data refresh — do NOT duplicate server-fetched data in client state
- Forms use react-hook-form + zod and submit the server action through `useActionState` (never the deprecated `useFormState`); see `use-category-form.ts`.

## State

- Use URL searchParams for filter/pagination/period state — update via `router.replace` to trigger server re-renders
- Client hooks manage UI state only (dialog open/close, editing entity) — never list data that comes from the server

## Routing

- Use `NavigationLink` from `packages/next-shared/src/i18n/navigation/NavigationLink.tsx` instead of Next.js default `Link` for navigation links that need active state tracking.
- Use `redirect`, `usePathname`, `useRouter` from `packages/next-shared/src/i18n/navigation/navigation.ts` instead of `next/link` and `next/navigation` to ensure proper i18n routing. APIs next-intl does not wrap (`useSearchParams`, `notFound`) still come from `next/navigation`.
- NEVER hardcode route path literals (`'/sign-in'`, `'/'`, …). Store them in the `ROUTES` `as const` map in `src/constants/routes.ts` and reference `ROUTES.signIn`, etc. everywhere — pages, `proxy.ts`, redirects, and `NavigationLink`/`UnderlineLink` hrefs.

## Async request APIs

`cookies()`, `headers()`, `draftMode()`, and the `params`/`searchParams` props of pages and layouts are async — always `await` them.
