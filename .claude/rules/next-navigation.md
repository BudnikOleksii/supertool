---
paths:
  - apps/money-tracker/src/**
  - 'packages/{shell,widgets}/src/**'
---

# Locale-aware navigation

Applies to the Next.js app and to the packages that render links or read the route (`packages/shell`, `packages/widgets`). Not checked by lint.

- Use `redirect`, `usePathname` and `useRouter` from `packages/next-shared/src/i18n/navigation/navigation.ts`, not from `next/navigation`, so the locale prefix is handled. APIs that next-intl does not wrap (`useSearchParams`, `notFound`) still come from `next/navigation`.
- Use `NavigationLink` from `packages/next-shared/src/i18n/navigation/NavigationLink.tsx` instead of the Next.js `Link` for navigation links that need active-state tracking.
