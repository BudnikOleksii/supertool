---
paths:
  - apps/*/src/**
  - 'packages/{app-shell,entities,features,widgets,surfaces}/src/**'
---

# Locale-aware navigation

Applies to the tool apps and to the packages that render links or read the route (`packages/app-shell`, `packages/entities`, `packages/features`, `packages/widgets`, `packages/surfaces`).

- Use `redirect`, `usePathname` and `useRouter` from `packages/shared/lib/src/i18n-navigation/navigation.ts`, not from `next/navigation`, so the locale prefix is handled. APIs that next-intl does not wrap (`useSearchParams`, `notFound`) still come from `next/navigation`. `no-restricted-imports` in the `.oxlintrc.json` of each tool app, `app-shell`, `features`, `widgets` and `surfaces` rejects `redirect`, `usePathname` and `useRouter` from it; `entities` may not import `next/navigation` at all (`next-boundaries/allowed-modules`).
- Use `Link` from `packages/shared/lib/src/i18n-navigation/navigation.ts`, not the one of Next.js. The frame (`packages/widgets`) marks the open page with its own matcher, `getActiveHref`.
