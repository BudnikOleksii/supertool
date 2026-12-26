---
paths:
  - apps/money-tracker/src/**
  - 'packages/{entities,features,widgets,surfaces}/src/**'
---

# Locale-aware navigation

Applies to the Next.js app and to the packages that render links or read the route (`packages/entities`, `packages/features`, `packages/widgets`, `packages/surfaces`).

- Use `redirect`, `usePathname` and `useRouter` from `packages/shared/lib/src/i18n-navigation/navigation.ts`, not from `next/navigation`, so the locale prefix is handled. APIs that next-intl does not wrap (`useSearchParams`, `notFound`) still come from `next/navigation`. `no-restricted-imports` in the `.oxlintrc.json` of the app, `features`, `widgets` and `surfaces` rejects `redirect`, `usePathname` and `useRouter` from it; `entities` may not import `next/navigation` at all (`next-boundaries/allowed-modules`).
- Use `NavigationLink` from `packages/shared/lib/src/i18n-navigation/NavigationLink.tsx` instead of the Next.js `Link` for navigation links that need active-state tracking. The frame (`packages/widgets`) uses `Link` with its own matcher.
