# Appendix — frontend inventory (ARCH-01)

Snapshot of `main` at `fc075f3` (2026-12-20). Companion to [target-architecture.md](target-architecture.md). It is not updated after a move: `packages/shared/src`, `packages/next-shared` and `packages/ui`, which it names, are gone since ARCH-04 and ARCH-05.

The file tables are generated: a throwaway script walks `git ls-files` for the seven frontend roots and applies an ordered list of path rules (first match wins); it fails on any file that no rule classifies. Tests, stories and `.module.scss` files follow the file they sit next to. The vendor tables are `git grep` results over the same roots, excluding `packages/shared/src/generated/**`, `*.json` and `*.md`.

How to read a row: **Target package / Slice / Segment** is where the file's content ends up. It does not promise a 1:1 `git mv`: a note such as "thin; body → surfaces/…" means the file is split. Every slice migration still writes its own Inventory + Mapping table (ws3 "Migration rules"); this appendix is the starting point, not a substitute.

Where a mapping rests on a decision of the ARCH-01 interview, the note names it (T-40 … T-56 in `docs/modernization/decisions.md`).

## 1. Vendor and global usage

596 tracked files in scope. Counts are files, not occurrences.

| Probe | Source files | Test files | Target |
| --- | --- | --- | --- |
| `process.env` | 2 | 0 | EnvConfig port + `adapter-env` |
| `localStorage` / `sessionStorage` | 0 | 0 | none → no `KeyValueStore` adapter; ban rule active from day one |
| `document.cookie` | 0 | 0 | none → no client `CookieService` |
| `next/headers` (`cookies()`) | 27 | 0 | only to forward the Cookie header to the API (+ one cookie purge) → moves into `app-shell` composition root |
| `better-auth` (any entry) | 2 | 0 | `adapter-auth` (`AuthGateway`, session-cookie check for the proxy) |
| auth client consumers (`authClient`) | 5 | 3 | switch to `usePorts().auth` |
| hey-api runtime SDK (`generated/sdk.gen`) | 27 | 16 | `adapter-backend-api` behind `BackendApi` |
| hey-api fetch client (`generated/client`) | 2 | 0 | `adapter-backend-api` |
| hey-api types (`generated/types.gen`) | 51 | 20 | `@supertool/core/src/api-contract` (T-16); allowed everywhere |
| `@hey-api/*` packages | 1 | 0 | generator config → `adapter-backend-api` |
| `next/navigation` | 6 | 0 | allowed in `ui` segments, `app-shell`, route files |
| `next/cache` | 12 | 0 | allowed in `features/*/api` only |
| `next/server` | 1 | 0 | `app-shell` proxy factory + app `proxy.ts` entry |
| `next/dynamic` | 2 | 0 | allowed in `ui` segments |
| `next/font/*` | 1 | 0 | `app-shell` document shell |
| `next` (types) | 2 | 0 | route files, `next.config.ts` |
| `next-intl` (client API) | 44 | 5 | framework; allowed in `ui` segments and `app-shell` |
| `next-intl/server` | 30 | 0 | allowed in server `ui`, `api`, `app-shell`, route files |
| `next-intl/{middleware,navigation,routing,plugin}` | 4 | 0 | `lib/i18n-navigation`, `app-shell`, `next.config.ts` |
| locale-aware navigation wrapper (`i18n/navigation`) | 41 | 30 | `@supertool/lib/src/i18n-navigation` |
| `next-themes` | 4 | 0 | allow-list: `app-shell` (provider), `widgets/*/ui` (switcher) |
| `recharts` | 2 | 0 | allow-list: `features/*/ui` |
| `lucide-react` | 17 | 2 | allowed in any `ui` segment |
| `sonner` | 2 | 0 | `shared/ui` only (already true) |
| `@radix-ui/*` | 12 | 0 | `shared/ui` only (already true); becomes `@base-ui/*` after DEP-09 |
| `react-hook-form` / `@hookform/resolvers` | 11 | 0 | allowed in `ui` segments |
| `zod` | 9 | 0 | allowed in `model`, `api`, adapters |
| `createContext` | 2 | 0 | `createStrictContext` factory |
| browser globals (`window.`, `document.`, `matchMedia`, `navigator.`) | 1 | 0 | UI-only use; no port |
| `console.*` | 1 | 0 | `ErrorReporter` port (T-46) |
| raw `fetch(` | 0 | 0 | none (hard rule 2 holds today) |
| `'use server'` files | 17 | 0 | server-action bindings (T-40) |
| React `cache()` readers | 11 | 0 | readers in `entities/*/api` and `features/*/api` |
| `zustand` / `effector` | 0 | 0 | none |
| `server-only` / `client-only` markers | 0 | 0 | none today; added to `api` readers and composition roots |

#### `process.env` — 2 source files

- `apps/money-tracker/src/env.ts`
- `packages/next-shared/src/client/create-server-api-client.ts`

#### `next/headers` (`cookies()`) — 27 source files

- `apps/money-tracker/src/actions/assign-default-categories.ts`
- `apps/money-tracker/src/actions/bulk-delete-transactions.ts`
- `apps/money-tracker/src/actions/complete-onboarding.ts`
- `apps/money-tracker/src/actions/create-category.ts`
- `apps/money-tracker/src/actions/create-transaction.ts`
- `apps/money-tracker/src/actions/delete-account.ts`
- `apps/money-tracker/src/actions/delete-category.ts`
- `apps/money-tracker/src/actions/delete-transaction.ts`
- `apps/money-tracker/src/actions/execute-transaction-import.ts`
- `apps/money-tracker/src/actions/export-transactions.ts`
- `apps/money-tracker/src/actions/fetch-category-breakdown.ts`
- `apps/money-tracker/src/actions/fetch-category-list.ts`
- `apps/money-tracker/src/actions/fetch-daily-spending.ts`
- `apps/money-tracker/src/actions/fetch-latest-transaction-date.ts`
- `apps/money-tracker/src/actions/fetch-monthly-summary.ts`
- `apps/money-tracker/src/actions/fetch-monthly-trend.ts`
- `apps/money-tracker/src/actions/fetch-profile.ts`
- `apps/money-tracker/src/actions/fetch-top-categories.ts`
- `apps/money-tracker/src/actions/fetch-transaction.ts`
- `apps/money-tracker/src/actions/fetch-transactions-by-category.ts`
- `apps/money-tracker/src/actions/fetch-transactions.ts`
- `apps/money-tracker/src/actions/preview-transaction-import.ts`
- `apps/money-tracker/src/actions/update-category.ts`
- `apps/money-tracker/src/actions/update-default-currency.ts`
- `apps/money-tracker/src/actions/update-locale.ts`
- `apps/money-tracker/src/actions/update-profile.ts`
- `apps/money-tracker/src/actions/update-transaction.ts`

#### `better-auth` (any entry) — 2 source files

- `apps/money-tracker/src/proxy.ts`
- `packages/widgets/src/auth/auth-client.ts`

#### auth client consumers (`authClient`) — 5 source files

- `apps/money-tracker/src/app/[locale]/AppShellSection.tsx`
- `packages/widgets/src/auth/auth-client.ts`
- `packages/widgets/src/components/change-password-form/ChangePasswordForm.tsx`
- `packages/widgets/src/components/sign-in-form/SignInForm.tsx`
- `packages/widgets/src/components/sign-up-form/SignUpForm.tsx`

#### hey-api runtime SDK (`generated/sdk.gen`) — 27 source files

- `apps/money-tracker/src/actions/assign-default-categories.ts`
- `apps/money-tracker/src/actions/bulk-delete-transactions.ts`
- `apps/money-tracker/src/actions/complete-onboarding.ts`
- `apps/money-tracker/src/actions/create-category.ts`
- `apps/money-tracker/src/actions/create-transaction.ts`
- `apps/money-tracker/src/actions/delete-account.ts`
- `apps/money-tracker/src/actions/delete-category.ts`
- `apps/money-tracker/src/actions/delete-transaction.ts`
- `apps/money-tracker/src/actions/execute-transaction-import.ts`
- `apps/money-tracker/src/actions/export-transactions.ts`
- `apps/money-tracker/src/actions/fetch-category-breakdown.ts`
- `apps/money-tracker/src/actions/fetch-category-list.ts`
- `apps/money-tracker/src/actions/fetch-daily-spending.ts`
- `apps/money-tracker/src/actions/fetch-latest-transaction-date.ts`
- `apps/money-tracker/src/actions/fetch-monthly-summary.ts`
- `apps/money-tracker/src/actions/fetch-monthly-trend.ts`
- `apps/money-tracker/src/actions/fetch-profile.ts`
- `apps/money-tracker/src/actions/fetch-top-categories.ts`
- `apps/money-tracker/src/actions/fetch-transaction.ts`
- `apps/money-tracker/src/actions/fetch-transactions-by-category.ts`
- `apps/money-tracker/src/actions/fetch-transactions.ts`
- `apps/money-tracker/src/actions/preview-transaction-import.ts`
- `apps/money-tracker/src/actions/update-category.ts`
- `apps/money-tracker/src/actions/update-default-currency.ts`
- `apps/money-tracker/src/actions/update-locale.ts`
- `apps/money-tracker/src/actions/update-profile.ts`
- `apps/money-tracker/src/actions/update-transaction.ts`

#### hey-api fetch client (`generated/client`) — 2 source files

- `packages/next-shared/src/client/create-browser-api-client.ts`
- `packages/next-shared/src/client/create-server-api-client.ts`

#### hey-api types (`generated/types.gen`) — 51 source files

- `apps/money-tracker/src/actions/assign-default-categories.ts`
- `apps/money-tracker/src/actions/delete-category.ts`
- `apps/money-tracker/src/actions/export-transactions.ts`
- `apps/money-tracker/src/actions/fetch-category-breakdown.ts`
- `apps/money-tracker/src/actions/fetch-category-list.ts`
- `apps/money-tracker/src/actions/fetch-daily-spending.ts`
- `apps/money-tracker/src/actions/fetch-monthly-summary.ts`
- `apps/money-tracker/src/actions/fetch-monthly-trend.ts`
- `apps/money-tracker/src/actions/fetch-profile.ts`
- `apps/money-tracker/src/actions/fetch-top-categories.ts`
- `apps/money-tracker/src/actions/fetch-transaction.ts`
- `apps/money-tracker/src/actions/fetch-transactions-by-category.ts`
- `apps/money-tracker/src/actions/fetch-transactions.ts`
- `apps/money-tracker/src/app/[locale]/categories/components/category-form/CategoryForm.tsx`
- `apps/money-tracker/src/app/[locale]/categories/components/category-form/hooks/use-category-form.ts`
- `apps/money-tracker/src/app/[locale]/categories/components/category-tree/CategoryTree.tsx`
- `apps/money-tracker/src/app/[locale]/categories/components/delete-category-dialog/DeleteCategoryDialog.tsx`
- `apps/money-tracker/src/app/[locale]/categories/components/delete-category-dialog/hooks/use-delete-category.ts`
- `apps/money-tracker/src/app/[locale]/categories/utils/category-hierarchy.ts`
- `apps/money-tracker/src/app/[locale]/dashboard/components/dashboard-daily-spending/DashboardDailySpending.tsx`
- `apps/money-tracker/src/app/[locale]/dashboard/components/dashboard-filters/DashboardFilters.tsx`
- `apps/money-tracker/src/app/[locale]/dashboard/components/dashboard-recent-transactions/DashboardRecentTransactions.tsx`
- `apps/money-tracker/src/app/[locale]/dashboard/components/dashboard-trend/DashboardTrend.tsx`
- `apps/money-tracker/src/app/[locale]/onboarding/components/categories-step/hooks/use-categories-step.ts`
- `apps/money-tracker/src/app/[locale]/settings/components/profile-form/ProfileForm.tsx`
- `apps/money-tracker/src/app/[locale]/settings/components/profile-form/hooks/use-profile-form.ts`
- `apps/money-tracker/src/app/[locale]/transactions/by-category/components/by-category-accordion/ByCategoryAccordion.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/category-picker/CategoryPicker.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/category-picker/hooks/use-category-picker.ts`
- `apps/money-tracker/src/app/[locale]/transactions/components/export-menu/types.ts`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-card/TransactionCard.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-filters/TransactionFilters.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-form/TransactionForm.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-form/hooks/use-transaction-form.ts`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-list-server/TransactionListServer.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-list/TransactionList.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-row-actions/TransactionRowActions.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/import/components/import-result-panel/ImportResultPanel.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/utils/build-transaction-request-body.ts`
- `apps/money-tracker/src/app/[locale]/transactions/utils/build-transactions-redirect-query.ts`
- `apps/money-tracker/src/app/[locale]/transactions/utils/get-category-label.ts`
- `apps/money-tracker/src/app/[locale]/transactions/utils/group-transaction-list-by-date.ts`
- `apps/money-tracker/src/app/[locale]/transactions/utils/parse-transactions-search-params.ts`
- `apps/money-tracker/src/components/bulk-delete/types.ts`
- `apps/money-tracker/src/components/transaction-import/import-preview-panel/ImportPreviewPanel.tsx`
- `apps/money-tracker/src/components/transaction-import/near-duplicate-alert/NearDuplicateAlert.tsx`
- `apps/money-tracker/src/constants/transaction.ts`
- `apps/money-tracker/src/types/transaction-import.ts`
- `apps/money-tracker/src/utils/parse-dashboard-search-params.ts`
- `apps/money-tracker/src/utils/resolve-onboarded-profile.ts`
- `apps/money-tracker/src/utils/transaction-import/prepare-import-error-state.ts`

#### `@hey-api/*` packages — 1 source file

- `packages/shared/openapi-ts.config.ts`

#### `next/navigation` — 6 source files

- `apps/money-tracker/src/app/[locale]/dashboard/components/dashboard-filters/hooks/use-dashboard-filters.ts`
- `apps/money-tracker/src/app/[locale]/settings/components/delete-account-section/hooks/use-delete-account.ts`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-filters/hooks/use-transaction-filters.ts`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-pagination/TransactionPagination.tsx`
- `apps/money-tracker/src/components/month-navigator/MonthNavigator.tsx`
- `apps/money-tracker/src/i18n/request.ts`

#### `next/cache` — 12 source files

- `apps/money-tracker/src/actions/assign-default-categories.ts`
- `apps/money-tracker/src/actions/bulk-delete-transactions.ts`
- `apps/money-tracker/src/actions/complete-onboarding.ts`
- `apps/money-tracker/src/actions/create-category.ts`
- `apps/money-tracker/src/actions/delete-category.ts`
- `apps/money-tracker/src/actions/update-category.ts`
- `apps/money-tracker/src/actions/update-default-currency.ts`
- `apps/money-tracker/src/actions/update-locale.ts`
- `apps/money-tracker/src/actions/update-profile.ts`
- `apps/money-tracker/src/app/[locale]/transactions/utils/redirect-after-transaction-delete.ts`
- `apps/money-tracker/src/app/[locale]/transactions/utils/redirect-to-transaction-month.ts`
- `apps/money-tracker/src/utils/transaction-import/revalidate-import-targets.ts`

#### `next/server` — 1 source file

- `apps/money-tracker/src/proxy.ts`

#### `next/dynamic` — 2 source files

- `apps/money-tracker/src/app/[locale]/dashboard/components/dashboard-daily-spending/DashboardDailySpending.tsx`
- `apps/money-tracker/src/app/[locale]/dashboard/components/dashboard-trend/DashboardTrend.tsx`

#### `next/font/*` — 1 source file

- `apps/money-tracker/src/app/[locale]/layout.tsx`

#### `next` (types) — 2 source files

- `apps/money-tracker/next.config.ts`
- `apps/money-tracker/src/app/[locale]/page.tsx`

#### `next-intl` (client API) — 44 source files

- `apps/money-tracker/src/app/[locale]/categories/components/category-form/CategoryForm.tsx`
- `apps/money-tracker/src/app/[locale]/categories/components/category-tree/CategoryTree.tsx`
- `apps/money-tracker/src/app/[locale]/categories/components/delete-category-dialog/DeleteCategoryDialog.tsx`
- `apps/money-tracker/src/app/[locale]/components/landing/advantages-section/AdvantagesSection.tsx`
- `apps/money-tracker/src/app/[locale]/components/landing/faq-section/FaqSection.tsx`
- `apps/money-tracker/src/app/[locale]/components/landing/footer-section/FooterSection.tsx`
- `apps/money-tracker/src/app/[locale]/components/landing/hero-section/HeroSection.tsx`
- `apps/money-tracker/src/app/[locale]/components/landing/reviews-section/ReviewsSection.tsx`
- `apps/money-tracker/src/app/[locale]/dashboard/components/dashboard-filters/DashboardFilters.tsx`
- `apps/money-tracker/src/app/[locale]/layout.tsx`
- `apps/money-tracker/src/app/[locale]/onboarding/components/categories-step/CategoriesStep.tsx`
- `apps/money-tracker/src/app/[locale]/onboarding/components/currency-step/CurrencyStep.tsx`
- `apps/money-tracker/src/app/[locale]/settings/components/delete-account-section/DeleteAccountSection.tsx`
- `apps/money-tracker/src/app/[locale]/settings/components/profile-form/ProfileForm.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/export-menu/ExportMenu.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-filters/TransactionFilters.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-form/TransactionForm.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-form/hooks/use-transaction-form.ts`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-pagination/TransactionPagination.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-row-actions/TransactionRowActions.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/import/components/import-page-content/ImportPageContent.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/import/components/import-result-panel/ImportResultPanel.tsx`
- `apps/money-tracker/src/components/bulk-delete/BulkDeleteConfirmDialog.tsx`
- `apps/money-tracker/src/components/bulk-delete/BulkDeleteProvider.tsx`
- `apps/money-tracker/src/components/month-navigator/MonthNavigator.tsx`
- `apps/money-tracker/src/components/transaction-import/import-dropzone/ImportDropzone.tsx`
- `apps/money-tracker/src/components/transaction-import/import-error-panel/ImportErrorPanel.tsx`
- `apps/money-tracker/src/components/transaction-import/import-preview-panel/ImportPreviewPanel.tsx`
- `apps/money-tracker/src/components/transaction-import/near-duplicate-alert/NearDuplicateAlert.tsx`
- `apps/storybook/src/stories/SignInForm.stories.tsx`
- `apps/storybook/src/stories/SignUpForm.stories.tsx`
- `packages/next-shared/src/i18n/utils/get-translation-message-fallback.ts`
- `packages/next-shared/src/i18n/utils/on-translate-error.ts`
- `packages/shell/src/components/app-shell/AppTopbar.tsx`
- `packages/shell/src/components/app-sidebar/AppSidebar.tsx`
- `packages/shell/src/components/app-sidebar/SidebarNavLink.tsx`
- `packages/shell/src/components/locale-switcher/LocaleSwitcher.tsx`
- `packages/shell/src/components/theme-switcher/ThemeSwitcher.tsx`
- `packages/shell/src/components/tool-nav/ToolNav.tsx`
- `packages/shell/src/components/user-menu/UserMenu.tsx`
- `packages/shell/src/components/user-menu/use-locale-radio.ts`
- `packages/widgets/src/components/change-password-form/ChangePasswordForm.tsx`
- `packages/widgets/src/components/sign-in-form/SignInForm.tsx`
- `packages/widgets/src/components/sign-up-form/SignUpForm.tsx`

#### `next-intl/server` — 30 source files

- `apps/money-tracker/src/actions/delete-account.ts`
- `apps/money-tracker/src/app/[locale]/categories/[id]/edit/page.tsx`
- `apps/money-tracker/src/app/[locale]/categories/new/page.tsx`
- `apps/money-tracker/src/app/[locale]/categories/page.tsx`
- `apps/money-tracker/src/app/[locale]/dashboard/components/dashboard-breakdown/DashboardBreakdown.tsx`
- `apps/money-tracker/src/app/[locale]/dashboard/components/dashboard-daily-spending/DashboardDailySpending.tsx`
- `apps/money-tracker/src/app/[locale]/dashboard/components/dashboard-recent-transactions/DashboardRecentTransactions.tsx`
- `apps/money-tracker/src/app/[locale]/dashboard/components/dashboard-summary/DashboardSummary.tsx`
- `apps/money-tracker/src/app/[locale]/dashboard/components/dashboard-top-categories/DashboardTopCategories.tsx`
- `apps/money-tracker/src/app/[locale]/dashboard/components/dashboard-trend/DashboardTrend.tsx`
- `apps/money-tracker/src/app/[locale]/dashboard/page.tsx`
- `apps/money-tracker/src/app/[locale]/layout.tsx`
- `apps/money-tracker/src/app/[locale]/onboarding/components/step-indicator/StepIndicator.tsx`
- `apps/money-tracker/src/app/[locale]/onboarding/page.tsx`
- `apps/money-tracker/src/app/[locale]/page.tsx`
- `apps/money-tracker/src/app/[locale]/settings/page.tsx`
- `apps/money-tracker/src/app/[locale]/sign-in/page.tsx`
- `apps/money-tracker/src/app/[locale]/sign-up/page.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/[id]/edit/page.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/by-category/[categoryId]/components/category-detail-list/CategoryDetailList.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/by-category/[categoryId]/page.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/by-category/components/by-category-accordion/ByCategoryAccordion.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/by-category/page.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-empty-state/TransactionEmptyState.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-error/TransactionError.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-list/TransactionList.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/import/page.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/new/page.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/page.tsx`
- `apps/money-tracker/src/i18n/request.ts`

#### `next-intl/{middleware,navigation,routing,plugin}` — 4 source files

- `apps/money-tracker/next.config.ts`
- `apps/money-tracker/src/proxy.ts`
- `packages/next-shared/src/i18n/navigation/navigation.ts`
- `packages/next-shared/src/i18n/routing.ts`

#### locale-aware navigation wrapper (`i18n/navigation`) — 41 source files

- `apps/money-tracker/src/actions/delete-account.ts`
- `apps/money-tracker/src/app/[locale]/AppShellSection.tsx`
- `apps/money-tracker/src/app/[locale]/categories/[id]/edit/page.tsx`
- `apps/money-tracker/src/app/[locale]/categories/components/category-form/CategoryForm.tsx`
- `apps/money-tracker/src/app/[locale]/categories/components/category-form/hooks/use-category-form.ts`
- `apps/money-tracker/src/app/[locale]/categories/components/category-tree/CategoryTree.tsx`
- `apps/money-tracker/src/app/[locale]/categories/new/page.tsx`
- `apps/money-tracker/src/app/[locale]/categories/page.tsx`
- `apps/money-tracker/src/app/[locale]/components/landing/footer-section/FooterSection.tsx`
- `apps/money-tracker/src/app/[locale]/components/landing/hero-section/HeroSection.tsx`
- `apps/money-tracker/src/app/[locale]/dashboard/components/dashboard-filters/hooks/use-dashboard-filters.ts`
- `apps/money-tracker/src/app/[locale]/dashboard/components/dashboard-recent-transactions/DashboardRecentTransactions.tsx`
- `apps/money-tracker/src/app/[locale]/onboarding/components/categories-step/hooks/use-categories-step.ts`
- `apps/money-tracker/src/app/[locale]/onboarding/components/currency-step/CurrencyStep.tsx`
- `apps/money-tracker/src/app/[locale]/onboarding/page.tsx`
- `apps/money-tracker/src/app/[locale]/page.tsx`
- `apps/money-tracker/src/app/[locale]/sign-in/page.tsx`
- `apps/money-tracker/src/app/[locale]/sign-up/SignUpFormSection.tsx`
- `apps/money-tracker/src/app/[locale]/sign-up/page.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/[id]/edit/page.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/by-category/[categoryId]/components/category-detail-list/CategoryDetailList.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/by-category/[categoryId]/page.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/by-category/components/by-category-accordion/ByCategoryAccordion.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-empty-state/TransactionEmptyState.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-filters/hooks/use-transaction-filters.ts`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-form/TransactionForm.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-list-server/TransactionListServer.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-pagination/TransactionPagination.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-row-actions/TransactionRowActions.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/import/components/import-result-panel/ImportResultPanel.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/new/page.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/page.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/utils/redirect-after-transaction-delete.ts`
- `apps/money-tracker/src/app/[locale]/transactions/utils/redirect-to-transaction-month.ts`
- `apps/money-tracker/src/components/month-navigator/MonthNavigator.tsx`
- `apps/money-tracker/src/utils/resolve-onboarded-profile.ts`
- `packages/shell/src/components/app-sidebar/AppSidebar.tsx`
- `packages/shell/src/components/app-sidebar/SidebarNavLink.tsx`
- `packages/shell/src/components/locale-switcher/LocaleSwitcher.tsx`
- `packages/shell/src/components/tool-nav/ToolNav.tsx`
- `packages/shell/src/components/user-menu/use-locale-radio.ts`

#### `next-themes` — 4 source files

- `apps/money-tracker/src/app/[locale]/layout.tsx`
- `apps/storybook/.storybook/preview.ts`
- `packages/shell/src/components/theme-switcher/ThemeSwitcher.tsx`
- `packages/shell/src/components/user-menu/use-theme-radio.ts`

#### `recharts` — 2 source files

- `apps/money-tracker/src/app/[locale]/dashboard/components/dashboard-daily-spending/DashboardDailySpendingContent.tsx`
- `apps/money-tracker/src/app/[locale]/dashboard/components/dashboard-trend/DashboardTrendContent.tsx`

#### `lucide-react` — 17 source files

- `apps/money-tracker/src/app/[locale]/AppShellSection.tsx`
- `apps/money-tracker/src/app/[locale]/components/landing/advantages-section/AdvantagesSection.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/by-category/[categoryId]/page.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/by-category/components/by-category-accordion/ByCategoryAccordion.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/category-picker/CategoryPicker.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/export-menu/ExportMenu.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-row-actions/TransactionRowActions.tsx`
- `apps/money-tracker/src/components/transaction-import/import-dropzone/ImportDropzone.tsx`
- `packages/shell/src/components/app-shell/AppTopbar.tsx`
- `packages/shell/src/components/app-shell/types.ts`
- `packages/shell/src/components/app-sidebar/AppSidebar.tsx`
- `packages/ui/src/components/molecules/accordion/Accordion.tsx`
- `packages/ui/src/components/molecules/breadcrumb/Breadcrumb.tsx`
- `packages/ui/src/components/molecules/dropdown-menu/DropdownMenu.tsx`
- `packages/ui/src/components/molecules/error-state/ErrorState.tsx`
- `packages/ui/src/components/molecules/pagination/Pagination.tsx`
- `packages/ui/src/components/molecules/toaster/Toaster.tsx`

#### `sonner` — 2 source files

- `packages/ui/src/components/molecules/toaster/Toaster.tsx`
- `packages/ui/src/components/molecules/toaster/toast.ts`

#### `@radix-ui/*` — 12 source files

- `packages/ui/src/components/atoms/aspect-ratio/AspectRatio.tsx`
- `packages/ui/src/components/atoms/avatar/Avatar.tsx`
- `packages/ui/src/components/atoms/checkbox/Checkbox.tsx`
- `packages/ui/src/components/atoms/radio-group/RadioGroup.tsx`
- `packages/ui/src/components/atoms/select/Select.tsx`
- `packages/ui/src/components/atoms/separator/Separator.tsx`
- `packages/ui/src/components/molecules/accordion/Accordion.tsx`
- `packages/ui/src/components/molecules/alert-dialog/AlertDialog.tsx`
- `packages/ui/src/components/molecules/breadcrumb/Breadcrumb.tsx`
- `packages/ui/src/components/molecules/combobox/Combobox.tsx`
- `packages/ui/src/components/molecules/dialog/Dialog.tsx`
- `packages/ui/src/components/molecules/dropdown-menu/DropdownMenu.tsx`

#### `react-hook-form` / `@hookform/resolvers` — 11 source files

- `apps/money-tracker/src/app/[locale]/categories/components/category-form/CategoryForm.tsx`
- `apps/money-tracker/src/app/[locale]/categories/components/category-form/hooks/use-category-form.ts`
- `apps/money-tracker/src/app/[locale]/onboarding/components/currency-step/CurrencyStep.tsx`
- `apps/money-tracker/src/app/[locale]/settings/components/delete-account-section/hooks/use-delete-account.ts`
- `apps/money-tracker/src/app/[locale]/settings/components/profile-form/ProfileForm.tsx`
- `apps/money-tracker/src/app/[locale]/settings/components/profile-form/hooks/use-profile-form.ts`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-form/TransactionForm.tsx`
- `apps/money-tracker/src/app/[locale]/transactions/components/transaction-form/hooks/use-transaction-form.ts`
- `packages/widgets/src/components/change-password-form/ChangePasswordForm.tsx`
- `packages/widgets/src/components/sign-in-form/SignInForm.tsx`
- `packages/widgets/src/components/sign-up-form/SignUpForm.tsx`

#### `zod` — 9 source files

- `apps/money-tracker/src/actions/update-default-currency.ts`
- `apps/money-tracker/src/actions/update-locale.ts`
- `apps/money-tracker/src/app/[locale]/categories/constants/category-form-schema.ts`
- `apps/money-tracker/src/app/[locale]/onboarding/components/currency-step/currency-step-schema.ts`
- `apps/money-tracker/src/app/[locale]/settings/constants/delete-account-form-schema.ts`
- `apps/money-tracker/src/app/[locale]/settings/constants/profile-form-schema.ts`
- `apps/money-tracker/src/app/[locale]/transactions/constants/transaction-form-schema.ts`
- `apps/money-tracker/src/env.ts`
- `packages/widgets/src/constants/auth-form-schema.ts`

#### `createContext` — 2 source files

- `apps/money-tracker/src/components/bulk-delete/BulkDeleteContext.ts`
- `packages/shell/src/components/sidebar-provider/SidebarProvider.tsx`

#### browser globals (`window.`, `document.`, `matchMedia`, `navigator.`) — 1 source file

- `packages/shell/src/components/sidebar-provider/SidebarProvider.tsx`

#### `console.*` — 1 source file

- `packages/next-shared/src/i18n/utils/on-translate-error.ts`

#### `'use server'` files — 17 source files

- `apps/money-tracker/src/actions/assign-default-categories.ts`
- `apps/money-tracker/src/actions/bulk-delete-transactions.ts`
- `apps/money-tracker/src/actions/complete-onboarding.ts`
- `apps/money-tracker/src/actions/create-category.ts`
- `apps/money-tracker/src/actions/create-transaction.ts`
- `apps/money-tracker/src/actions/delete-account.ts`
- `apps/money-tracker/src/actions/delete-category.ts`
- `apps/money-tracker/src/actions/delete-transaction.ts`
- `apps/money-tracker/src/actions/execute-transaction-import.ts`
- `apps/money-tracker/src/actions/export-transactions.ts`
- `apps/money-tracker/src/actions/fetch-profile-locale.ts`
- `apps/money-tracker/src/actions/preview-transaction-import.ts`
- `apps/money-tracker/src/actions/update-category.ts`
- `apps/money-tracker/src/actions/update-default-currency.ts`
- `apps/money-tracker/src/actions/update-locale.ts`
- `apps/money-tracker/src/actions/update-profile.ts`
- `apps/money-tracker/src/actions/update-transaction.ts`

#### React `cache()` readers — 11 source files

- `apps/money-tracker/src/actions/fetch-category-breakdown.ts`
- `apps/money-tracker/src/actions/fetch-category-list.ts`
- `apps/money-tracker/src/actions/fetch-daily-spending.ts`
- `apps/money-tracker/src/actions/fetch-latest-transaction-date.ts`
- `apps/money-tracker/src/actions/fetch-monthly-summary.ts`
- `apps/money-tracker/src/actions/fetch-monthly-trend.ts`
- `apps/money-tracker/src/actions/fetch-profile.ts`
- `apps/money-tracker/src/actions/fetch-top-categories.ts`
- `apps/money-tracker/src/actions/fetch-transaction.ts`
- `apps/money-tracker/src/actions/fetch-transactions-by-category.ts`
- `apps/money-tracker/src/actions/fetch-transactions.ts`

### What the greps change in the adapter list

| Draft adapter (ws3) | Verdict | Evidence |
| --- | --- | --- |
| `adapter-env` | **Keep** | Two readers of `process.env`: `apps/money-tracker/src/env.ts` (used only by `next.config.ts`) and `create-server-api-client.ts`. One variable: `API_URL`. |
| `adapter-backend-api` | **Keep** | The runtime SDK is imported by exactly the 27 files of `apps/money-tracker/src/actions/` and nowhere else. The fetch client is created in one place, `create-server-api-client.ts`. |
| `adapter-auth` | **Keep** | The better-auth React client is created in `packages/widgets/src/auth/auth-client.ts` and consumed by four files (three forms + `AppShellSection.tsx` for sign-out). `proxy.ts` uses `better-auth/cookies` for the session-cookie check. `delete-account.ts` knows the `better-auth` cookie prefix as a string. |
| `adapter-cookies` | **Drop** | No `document.cookie`, no cookie library. `cookies()` from `next/headers` appears in 27 files, always to forward the incoming Cookie header to the API; one file also deletes the auth cookies. That is request plumbing of the server composition root plus one `AuthGateway` server method, not a general cookie service. |
| `adapter-key-value-store` | **Drop** | Zero uses of `localStorage` / `sessionStorage`. The ban rule is still active from day one; the adapter is created when the first real need appears. |
| `adapter-error-reporter` | **Keep, minimal (T-46)** | One `console.error` today (`on-translate-error.ts`). Server actions currently swallow unexpected failures into an `UNKNOWN` code without logging. |

Other findings:

- `packages/next-shared/src/client/create-browser-api-client.ts` has no importer except its own test: the browser never calls the generated client. All API traffic from the browser goes through server actions, or through the better-auth client via the `/api/*` rewrite. It is deleted, not migrated.
- `packages/shared/src/utils/noop.ts` had three importers, all tests of `packages/shell`; 04b deleted it.
- `apps/money-tracker/src/constants/currency-option-list.ts` and `app/[locale]/transactions/constants/currency-option-list.ts` are byte-identical duplicates.
- There are no toasts in the app: `sonner` is imported only inside `packages/ui`, and `Toaster` is mounted nowhere in `apps/money-tracker`. No `Notifier` port is needed.
- Two contexts are created with a bare `createContext`: `BulkDeleteContext.ts` and `SidebarProvider.tsx`.
- `apps/api` imports from `@supertool/shared` too: 13 `constants/*` modules, `types/object-values-union`, `utils/full-name`, and (in one place) the generated client. The split of `packages/shared` therefore changes API imports as well (T-44).
- `next.config.ts` lists `transpilePackages` by hand and reads `API_URL` at build time for the `/api/*` rewrite (T-48).

## 2. File inventory

### Files per target unit

| Target unit | Files |
| --- | --- |
| — · deleted | 4 |
| — · package config | 15 |
| @supertool/adapter-auth · adapter | 1 |
| @supertool/adapter-backend-api · adapter | 2 |
| @supertool/adapter-backend-api · generated | 14 |
| @supertool/adapter-backend-api · package config | 1 |
| @supertool/adapter-env · adapter | 1 |
| @supertool/app-shell · guards | 2 |
| @supertool/app-shell · i18n | 5 |
| @supertool/app-shell · providers | 1 |
| @supertool/app-shell · proxy | 1 |
| @supertool/config · api-limits | 11 |
| @supertool/config · i18n | 2 |
| @supertool/config · routes | 1 |
| @supertool/config · tools-registry | 1 |
| @supertool/core · api-contract | 1 |
| @supertool/core · app-error | 2 |
| @supertool/core · primitives/date | 4 |
| @supertool/core · primitives/full-name | 2 |
| @supertool/core · primitives/money | 7 |
| @supertool/core · primitives/search-params | 1 |
| @supertool/core · primitives/utility-types | 1 |
| @supertool/core · primitives/with-cache | 1 |
| @supertool/entities · category | 8 |
| @supertool/entities · period | 7 |
| @supertool/entities · session | 2 |
| @supertool/entities · transaction | 6 |
| @supertool/features · analytics | 48 |
| @supertool/features · auth | 12 |
| @supertool/features · bulk-delete | 15 |
| @supertool/features · categories-manage | 16 |
| @supertool/features · delete-account | 7 |
| @supertool/features · onboarding | 18 |
| @supertool/features · period-select | 4 |
| @supertool/features · profile | 9 |
| @supertool/features · transaction-delete | 7 |
| @supertool/features · transaction-form | 13 |
| @supertool/features · transactions-by-category | 12 |
| @supertool/features · transactions-export | 10 |
| @supertool/features · transactions-import | 32 |
| @supertool/features · transactions-list | 29 |
| @supertool/lib · action-state | 1 |
| @supertool/lib · debounce | 2 |
| @supertool/lib · i18n-navigation | 4 |
| @supertool/surfaces · auth | 4 |
| @supertool/surfaces · categories | 3 |
| @supertool/surfaces · dashboard | 1 |
| @supertool/surfaces · landing | 17 |
| @supertool/surfaces · onboarding | 1 |
| @supertool/surfaces · settings | 1 |
| @supertool/surfaces · transactions | 6 |
| @supertool/ui · ui | 102 |
| @supertool/widgets (new) · app-frame | 27 |
| @supertool/widgets (new) · package config | 5 |
| apps/money-tracker · config | 8 |
| apps/money-tracker · messages | 26 |
| apps/money-tracker · route | 17 |
| apps/storybook · stories | 2 |
| apps/storybook · tooling app | 33 |

### `apps/money-tracker` (349 files)

| Source file | Kind | Target package | Slice | Segment | Note |
| --- | --- | --- | --- | --- | --- |
| `.env.example` | other | apps/money-tracker | — | config | stays |
| `.oxlintrc.json` | json | apps/money-tracker | — | config | stays |
| `messages/en/auth-shared.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/en/categories-page.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/en/dashboard-page.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/en/home-page.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/en/navigation.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/en/onboarding-page.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/en/settings-page.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/en/sign-in-page.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/en/sign-up-page.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/en/transaction-form.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/en/transactions-by-category-page.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/en/transactions-import-page.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/en/transactions-page.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/uk/auth-shared.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/uk/categories-page.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/uk/dashboard-page.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/uk/home-page.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/uk/navigation.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/uk/onboarding-page.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/uk/settings-page.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/uk/sign-in-page.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/uk/sign-up-page.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/uk/transaction-form.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/uk/transactions-by-category-page.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/uk/transactions-import-page.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `messages/uk/transactions-page.json` | json | apps/money-tracker | — | messages | stays; namespace files re-cut per slice/surface |
| `next.config.ts` | ts | apps/money-tracker | — | config | stays; keeps a local parse of `API_URL` (T-48) |
| `package.json` | json | apps/money-tracker | — | config | stays |
| `src/actions/assign-default-categories.test.ts` | test | @supertool/features | onboarding | api |  |
| `src/actions/assign-default-categories.ts` | ts | @supertool/features | onboarding | api |  |
| `src/actions/bulk-delete-transactions.test.ts` | test | @supertool/features | bulk-delete | api |  |
| `src/actions/bulk-delete-transactions.ts` | ts | @supertool/features | bulk-delete | api |  |
| `src/actions/complete-onboarding.test.ts` | test | @supertool/features | onboarding | api |  |
| `src/actions/complete-onboarding.ts` | ts | @supertool/features | onboarding | api |  |
| `src/actions/create-category.ts` | ts | @supertool/features | categories-manage | api |  |
| `src/actions/create-transaction.test.ts` | test | @supertool/features | transaction-form | api |  |
| `src/actions/create-transaction.ts` | ts | @supertool/features | transaction-form | api |  |
| `src/actions/delete-account.test.ts` | test | @supertool/features | delete-account | api |  |
| `src/actions/delete-account.ts` | ts | @supertool/features | delete-account | api | the cookie purge is in `adapter-auth` |
| `src/actions/delete-category.ts` | ts | @supertool/features | categories-manage | api |  |
| `src/actions/delete-transaction.test.ts` | test | @supertool/features | transaction-delete | api |  |
| `src/actions/delete-transaction.ts` | ts | @supertool/features | transaction-delete | api |  |
| `src/actions/execute-transaction-import.test.ts` | test | @supertool/features | transactions-import | api |  |
| `src/actions/execute-transaction-import.ts` | ts | @supertool/features | transactions-import | api |  |
| `src/actions/export-transactions.test.ts` | test | @supertool/features | transactions-export | api |  |
| `src/actions/export-transactions.ts` | ts | @supertool/features | transactions-export | api |  |
| `src/actions/fetch-category-breakdown.ts` | ts | @supertool/features | analytics | api |  |
| `src/actions/fetch-category-list.ts` | ts | @supertool/entities | category | api | shared read |
| `src/actions/fetch-daily-spending.test.ts` | test | @supertool/features | analytics | api |  |
| `src/actions/fetch-daily-spending.ts` | ts | @supertool/features | analytics | api |  |
| `src/actions/fetch-latest-transaction-date.ts` | ts | @supertool/entities | period | api | shared read |
| `src/actions/fetch-monthly-summary.ts` | ts | @supertool/features | analytics | api |  |
| `src/actions/fetch-monthly-trend.ts` | ts | @supertool/features | analytics | api |  |
| `src/actions/fetch-profile-locale.ts` | ts | @supertool/entities | session | api | shared read |
| `src/actions/fetch-profile.ts` | ts | @supertool/entities | session | api | shared read |
| `src/actions/fetch-top-categories.test.ts` | test | @supertool/features | analytics | api |  |
| `src/actions/fetch-top-categories.ts` | ts | @supertool/features | analytics | api |  |
| `src/actions/fetch-transaction.ts` | ts | @supertool/features | transaction-form | api |  |
| `src/actions/fetch-transactions-by-category.test.ts` | test | @supertool/features | transactions-by-category | api |  |
| `src/actions/fetch-transactions-by-category.ts` | ts | @supertool/features | transactions-by-category | api |  |
| `src/actions/fetch-transactions.ts` | ts | @supertool/entities | transaction | api | shared read |
| `src/actions/preview-transaction-import.test.ts` | test | @supertool/features | transactions-import | api |  |
| `src/actions/preview-transaction-import.ts` | ts | @supertool/features | transactions-import | api |  |
| `src/actions/update-category.ts` | ts | @supertool/features | categories-manage | api |  |
| `src/actions/update-default-currency.test.ts` | test | @supertool/features | onboarding | api |  |
| `src/actions/update-default-currency.ts` | ts | @supertool/features | onboarding | api |  |
| `src/actions/update-locale.test.ts` | test | @supertool/features | profile | api |  |
| `src/actions/update-locale.ts` | ts | @supertool/features | profile | api |  |
| `src/actions/update-profile.test.ts` | test | @supertool/features | profile | api |  |
| `src/actions/update-profile.ts` | ts | @supertool/features | profile | api |  |
| `src/actions/update-transaction.test.ts` | test | @supertool/features | transaction-form | api |  |
| `src/actions/update-transaction.ts` | ts | @supertool/features | transaction-form | api |  |
| `src/app/[locale]/AppShellSection.tsx` | tsx | @supertool/app-shell | — | providers | frame composition: nav config from tool config, sign-out, locale change |
| `src/app/[locale]/categories/[id]/edit/page.module.scss` | style | @supertool/surfaces | categories | ui |  |
| `src/app/[locale]/categories/[id]/edit/page.tsx` | tsx | apps/money-tracker | — | route | thin; body → surfaces/categories/ui |
| `src/app/[locale]/categories/components/category-form/CategoryForm.module.scss` | style | @supertool/features | categories-manage | ui |  |
| `src/app/[locale]/categories/components/category-form/CategoryForm.test.tsx` | test | @supertool/features | categories-manage | ui |  |
| `src/app/[locale]/categories/components/category-form/CategoryForm.tsx` | tsx | @supertool/features | categories-manage | ui |  |
| `src/app/[locale]/categories/components/category-form/hooks/use-category-form.ts` | ts | @supertool/features | categories-manage | ui |  |
| `src/app/[locale]/categories/components/category-list-server/CategoryListServer.tsx` | tsx | @supertool/features | categories-manage | ui |  |
| `src/app/[locale]/categories/components/category-tree/CategoryTree.module.scss` | style | @supertool/features | categories-manage | ui |  |
| `src/app/[locale]/categories/components/category-tree/CategoryTree.test.tsx` | test | @supertool/features | categories-manage | ui |  |
| `src/app/[locale]/categories/components/category-tree/CategoryTree.tsx` | tsx | @supertool/features | categories-manage | ui |  |
| `src/app/[locale]/categories/components/delete-category-dialog/DeleteCategoryDialog.module.scss` | style | @supertool/features | categories-manage | ui |  |
| `src/app/[locale]/categories/components/delete-category-dialog/DeleteCategoryDialog.test.tsx` | test | @supertool/features | categories-manage | ui |  |
| `src/app/[locale]/categories/components/delete-category-dialog/DeleteCategoryDialog.tsx` | tsx | @supertool/features | categories-manage | ui |  |
| `src/app/[locale]/categories/components/delete-category-dialog/hooks/use-delete-category.ts` | ts | @supertool/features | categories-manage | ui |  |
| `src/app/[locale]/categories/constants/category-form-schema.ts` | ts | @supertool/features | categories-manage | model |  |
| `src/app/[locale]/categories/new/page.module.scss` | style | @supertool/surfaces | categories | ui |  |
| `src/app/[locale]/categories/new/page.tsx` | tsx | apps/money-tracker | — | route | thin; body → surfaces/categories/ui |
| `src/app/[locale]/categories/page.module.scss` | style | @supertool/surfaces | categories | ui |  |
| `src/app/[locale]/categories/page.tsx` | tsx | apps/money-tracker | — | route | thin; body → surfaces/categories/ui |
| `src/app/[locale]/categories/utils/category-hierarchy.ts` | ts | @supertool/entities | category | model | 4 consumers in 2 slices |
| `src/app/[locale]/components/landing/advantages-section/AdvantagesSection.module.scss` | style | @supertool/surfaces | landing | ui |  |
| `src/app/[locale]/components/landing/advantages-section/AdvantagesSection.test.tsx` | test | @supertool/surfaces | landing | ui |  |
| `src/app/[locale]/components/landing/advantages-section/AdvantagesSection.tsx` | tsx | @supertool/surfaces | landing | ui |  |
| `src/app/[locale]/components/landing/faq-section/FaqSection.module.scss` | style | @supertool/surfaces | landing | ui |  |
| `src/app/[locale]/components/landing/faq-section/FaqSection.test.tsx` | test | @supertool/surfaces | landing | ui |  |
| `src/app/[locale]/components/landing/faq-section/FaqSection.tsx` | tsx | @supertool/surfaces | landing | ui |  |
| `src/app/[locale]/components/landing/footer-section/FooterSection.module.scss` | style | @supertool/surfaces | landing | ui |  |
| `src/app/[locale]/components/landing/footer-section/FooterSection.test.tsx` | test | @supertool/surfaces | landing | ui |  |
| `src/app/[locale]/components/landing/footer-section/FooterSection.tsx` | tsx | @supertool/surfaces | landing | ui |  |
| `src/app/[locale]/components/landing/hero-section/HeroSection.module.scss` | style | @supertool/surfaces | landing | ui |  |
| `src/app/[locale]/components/landing/hero-section/HeroSection.test.tsx` | test | @supertool/surfaces | landing | ui |  |
| `src/app/[locale]/components/landing/hero-section/HeroSection.tsx` | tsx | @supertool/surfaces | landing | ui |  |
| `src/app/[locale]/components/landing/landing-page/LandingPage.module.scss` | style | @supertool/surfaces | landing | ui |  |
| `src/app/[locale]/components/landing/landing-page/LandingPage.tsx` | tsx | @supertool/surfaces | landing | ui |  |
| `src/app/[locale]/components/landing/reviews-section/ReviewsSection.module.scss` | style | @supertool/surfaces | landing | ui |  |
| `src/app/[locale]/components/landing/reviews-section/ReviewsSection.test.tsx` | test | @supertool/surfaces | landing | ui |  |
| `src/app/[locale]/components/landing/reviews-section/ReviewsSection.tsx` | tsx | @supertool/surfaces | landing | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-breakdown-skeleton/DashboardBreakdownSkeleton.module.scss` | style | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-breakdown-skeleton/DashboardBreakdownSkeleton.tsx` | tsx | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-breakdown/DashboardBreakdown.module.scss` | style | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-breakdown/DashboardBreakdown.test.tsx` | test | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-breakdown/DashboardBreakdown.tsx` | tsx | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-daily-spending-skeleton/DashboardDailySpendingSkeleton.module.scss` | style | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-daily-spending-skeleton/DashboardDailySpendingSkeleton.tsx` | tsx | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-daily-spending/DashboardDailySpending.module.scss` | style | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-daily-spending/DashboardDailySpending.test.tsx` | test | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-daily-spending/DashboardDailySpending.tsx` | tsx | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-daily-spending/DashboardDailySpendingContent.test.tsx` | test | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-daily-spending/DashboardDailySpendingContent.tsx` | tsx | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-filters/DashboardFilters.module.scss` | style | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-filters/DashboardFilters.test.tsx` | test | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-filters/DashboardFilters.tsx` | tsx | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-filters/constants.ts` | ts | @supertool/features | analytics | model |  |
| `src/app/[locale]/dashboard/components/dashboard-filters/hooks/use-dashboard-filters.ts` | ts | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-recent-transactions-skeleton/DashboardRecentTransactionsSkeleton.module.scss` | style | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-recent-transactions-skeleton/DashboardRecentTransactionsSkeleton.tsx` | tsx | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-recent-transactions/DashboardRecentTransactions.module.scss` | style | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-recent-transactions/DashboardRecentTransactions.test.tsx` | test | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-recent-transactions/DashboardRecentTransactions.tsx` | tsx | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-summary-skeleton/DashboardSummarySkeleton.module.scss` | style | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-summary-skeleton/DashboardSummarySkeleton.tsx` | tsx | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-summary/DashboardSummary.module.scss` | style | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-summary/DashboardSummary.test.tsx` | test | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-summary/DashboardSummary.tsx` | tsx | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-top-categories-skeleton/DashboardTopCategoriesSkeleton.module.scss` | style | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-top-categories-skeleton/DashboardTopCategoriesSkeleton.tsx` | tsx | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-top-categories/DashboardTopCategories.module.scss` | style | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-top-categories/DashboardTopCategories.test.tsx` | test | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-top-categories/DashboardTopCategories.tsx` | tsx | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-trend-skeleton/DashboardTrendSkeleton.module.scss` | style | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-trend-skeleton/DashboardTrendSkeleton.tsx` | tsx | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-trend/DashboardTrend.module.scss` | style | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-trend/DashboardTrend.test.tsx` | test | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-trend/DashboardTrend.tsx` | tsx | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-trend/DashboardTrendContent.test.tsx` | test | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/components/dashboard-trend/DashboardTrendContent.tsx` | tsx | @supertool/features | analytics | ui |  |
| `src/app/[locale]/dashboard/page.module.scss` | style | @supertool/surfaces | dashboard | ui |  |
| `src/app/[locale]/dashboard/page.tsx` | tsx | apps/money-tracker | — | route | thin; body → surfaces/dashboard/ui |
| `src/app/[locale]/layout.tsx` | tsx | apps/money-tracker | — | route | thin; document shell + provider tree → app-shell/providers |
| `src/app/[locale]/onboarding/components/categories-step/CategoriesStep.module.scss` | style | @supertool/features | onboarding | ui |  |
| `src/app/[locale]/onboarding/components/categories-step/CategoriesStep.test.tsx` | test | @supertool/features | onboarding | ui |  |
| `src/app/[locale]/onboarding/components/categories-step/CategoriesStep.tsx` | tsx | @supertool/features | onboarding | ui |  |
| `src/app/[locale]/onboarding/components/categories-step/hooks/use-categories-step.ts` | ts | @supertool/features | onboarding | ui |  |
| `src/app/[locale]/onboarding/components/currency-step/CurrencyStep.module.scss` | style | @supertool/features | onboarding | ui |  |
| `src/app/[locale]/onboarding/components/currency-step/CurrencyStep.test.tsx` | test | @supertool/features | onboarding | ui |  |
| `src/app/[locale]/onboarding/components/currency-step/CurrencyStep.tsx` | tsx | @supertool/features | onboarding | ui |  |
| `src/app/[locale]/onboarding/components/currency-step/currency-step-schema.ts` | ts | @supertool/features | onboarding | model |  |
| `src/app/[locale]/onboarding/components/step-indicator/StepIndicator.module.scss` | style | @supertool/features | onboarding | ui |  |
| `src/app/[locale]/onboarding/components/step-indicator/StepIndicator.test.tsx` | test | @supertool/features | onboarding | ui |  |
| `src/app/[locale]/onboarding/components/step-indicator/StepIndicator.tsx` | tsx | @supertool/features | onboarding | ui |  |
| `src/app/[locale]/onboarding/constants.ts` | ts | @supertool/features | onboarding | model |  |
| `src/app/[locale]/onboarding/page.module.scss` | style | @supertool/surfaces | onboarding | ui |  |
| `src/app/[locale]/onboarding/page.tsx` | tsx | apps/money-tracker | — | route | thin; body → surfaces/onboarding/ui |
| `src/app/[locale]/page.test.tsx` | test | apps/money-tracker | — | route | thin; body → surfaces/landing/ui |
| `src/app/[locale]/page.tsx` | tsx | apps/money-tracker | — | route | thin; body → surfaces/landing/ui |
| `src/app/[locale]/settings/components/delete-account-section/DeleteAccountSection.module.scss` | style | @supertool/features | delete-account | ui |  |
| `src/app/[locale]/settings/components/delete-account-section/DeleteAccountSection.test.tsx` | test | @supertool/features | delete-account | ui |  |
| `src/app/[locale]/settings/components/delete-account-section/DeleteAccountSection.tsx` | tsx | @supertool/features | delete-account | ui |  |
| `src/app/[locale]/settings/components/delete-account-section/hooks/use-delete-account.ts` | ts | @supertool/features | delete-account | ui |  |
| `src/app/[locale]/settings/components/profile-form/ProfileForm.module.scss` | style | @supertool/features | profile | ui |  |
| `src/app/[locale]/settings/components/profile-form/ProfileForm.test.tsx` | test | @supertool/features | profile | ui |  |
| `src/app/[locale]/settings/components/profile-form/ProfileForm.tsx` | tsx | @supertool/features | profile | ui |  |
| `src/app/[locale]/settings/components/profile-form/hooks/use-profile-form.ts` | ts | @supertool/features | profile | ui |  |
| `src/app/[locale]/settings/constants/delete-account-form-schema.ts` | ts | @supertool/features | delete-account | model |  |
| `src/app/[locale]/settings/constants/profile-form-schema.ts` | ts | @supertool/features | profile | model |  |
| `src/app/[locale]/settings/page.module.scss` | style | @supertool/surfaces | settings | ui |  |
| `src/app/[locale]/settings/page.tsx` | tsx | apps/money-tracker | — | route | thin; body → surfaces/settings/ui |
| `src/app/[locale]/sign-in/SignInFormSection.tsx` | tsx | @supertool/surfaces | auth | ui |  |
| `src/app/[locale]/sign-in/page.module.scss` | style | @supertool/surfaces | auth | ui |  |
| `src/app/[locale]/sign-in/page.tsx` | tsx | apps/money-tracker | — | route | thin; body → surfaces/auth/ui |
| `src/app/[locale]/sign-up/SignUpFormSection.tsx` | tsx | @supertool/surfaces | auth | ui |  |
| `src/app/[locale]/sign-up/page.module.scss` | style | @supertool/surfaces | auth | ui |  |
| `src/app/[locale]/sign-up/page.tsx` | tsx | apps/money-tracker | — | route | thin; body → surfaces/auth/ui |
| `src/app/[locale]/transactions/[id]/edit/page.module.scss` | style | @supertool/surfaces | transactions | ui |  |
| `src/app/[locale]/transactions/[id]/edit/page.tsx` | tsx | apps/money-tracker | — | route | thin; body → surfaces/transactions/ui |
| `src/app/[locale]/transactions/by-category/[categoryId]/components/category-detail-list/CategoryDetailList.module.scss` | style | @supertool/features | transactions-by-category | ui |  |
| `src/app/[locale]/transactions/by-category/[categoryId]/components/category-detail-list/CategoryDetailList.test.tsx` | test | @supertool/features | transactions-by-category | ui |  |
| `src/app/[locale]/transactions/by-category/[categoryId]/components/category-detail-list/CategoryDetailList.tsx` | tsx | @supertool/features | transactions-by-category | ui |  |
| `src/app/[locale]/transactions/by-category/[categoryId]/components/category-detail-skeleton/CategoryDetailSkeleton.module.scss` | style | @supertool/features | transactions-by-category | ui |  |
| `src/app/[locale]/transactions/by-category/[categoryId]/components/category-detail-skeleton/CategoryDetailSkeleton.tsx` | tsx | @supertool/features | transactions-by-category | ui |  |
| `src/app/[locale]/transactions/by-category/[categoryId]/page.module.scss` | style | @supertool/surfaces | transactions | ui |  |
| `src/app/[locale]/transactions/by-category/[categoryId]/page.tsx` | tsx | apps/money-tracker | — | route | thin; body → surfaces/transactions/ui |
| `src/app/[locale]/transactions/by-category/components/by-category-accordion/ByCategoryAccordion.module.scss` | style | @supertool/features | transactions-by-category | ui |  |
| `src/app/[locale]/transactions/by-category/components/by-category-accordion/ByCategoryAccordion.test.tsx` | test | @supertool/features | transactions-by-category | ui |  |
| `src/app/[locale]/transactions/by-category/components/by-category-accordion/ByCategoryAccordion.tsx` | tsx | @supertool/features | transactions-by-category | ui |  |
| `src/app/[locale]/transactions/by-category/components/by-category-skeleton/ByCategorySkeleton.module.scss` | style | @supertool/features | transactions-by-category | ui |  |
| `src/app/[locale]/transactions/by-category/components/by-category-skeleton/ByCategorySkeleton.tsx` | tsx | @supertool/features | transactions-by-category | ui |  |
| `src/app/[locale]/transactions/by-category/page.module.scss` | style | @supertool/surfaces | transactions | ui |  |
| `src/app/[locale]/transactions/by-category/page.tsx` | tsx | apps/money-tracker | — | route | thin; body → surfaces/transactions/ui |
| `src/app/[locale]/transactions/components/category-picker/CategoryPicker.module.scss` | style | @supertool/entities | category | ui | used by transaction-form and transactions-list |
| `src/app/[locale]/transactions/components/category-picker/CategoryPicker.test.tsx` | test | @supertool/entities | category | ui | used by transaction-form and transactions-list |
| `src/app/[locale]/transactions/components/category-picker/CategoryPicker.tsx` | tsx | @supertool/entities | category | ui | used by transaction-form and transactions-list |
| `src/app/[locale]/transactions/components/category-picker/constants.ts` | ts | @supertool/entities | category | ui | used by transaction-form and transactions-list |
| `src/app/[locale]/transactions/components/category-picker/hooks/use-category-picker.ts` | ts | @supertool/entities | category | ui | used by transaction-form and transactions-list |
| `src/app/[locale]/transactions/components/export-menu/ExportMenu.module.scss` | style | @supertool/features | transactions-export | ui |  |
| `src/app/[locale]/transactions/components/export-menu/ExportMenu.test.tsx` | test | @supertool/features | transactions-export | ui |  |
| `src/app/[locale]/transactions/components/export-menu/ExportMenu.tsx` | tsx | @supertool/features | transactions-export | ui |  |
| `src/app/[locale]/transactions/components/export-menu/download-blob.test.ts` | test | @supertool/features | transactions-export | ui |  |
| `src/app/[locale]/transactions/components/export-menu/download-blob.ts` | ts | @supertool/features | transactions-export | ui |  |
| `src/app/[locale]/transactions/components/export-menu/hooks/use-export-menu.ts` | ts | @supertool/features | transactions-export | ui |  |
| `src/app/[locale]/transactions/components/export-menu/types.ts` | ts | @supertool/features | transactions-export | model |  |
| `src/app/[locale]/transactions/components/transaction-card/TransactionCard.module.scss` | style | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-card/TransactionCard.test.tsx` | test | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-card/TransactionCard.tsx` | tsx | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-empty-state/TransactionEmptyState.module.scss` | style | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-empty-state/TransactionEmptyState.test.tsx` | test | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-empty-state/TransactionEmptyState.tsx` | tsx | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-error/TransactionError.module.scss` | style | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-error/TransactionError.test.tsx` | test | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-error/TransactionError.tsx` | tsx | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-filters/TransactionFilters.module.scss` | style | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-filters/TransactionFilters.test.tsx` | test | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-filters/TransactionFilters.tsx` | tsx | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-filters/constants.ts` | ts | @supertool/features | transactions-list | model |  |
| `src/app/[locale]/transactions/components/transaction-filters/hooks/use-transaction-filters.ts` | ts | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-form/TransactionForm.module.scss` | style | @supertool/features | transaction-form | ui |  |
| `src/app/[locale]/transactions/components/transaction-form/TransactionForm.test.tsx` | test | @supertool/features | transaction-form | ui |  |
| `src/app/[locale]/transactions/components/transaction-form/TransactionForm.tsx` | tsx | @supertool/features | transaction-form | ui |  |
| `src/app/[locale]/transactions/components/transaction-form/hooks/use-transaction-form.ts` | ts | @supertool/features | transaction-form | ui |  |
| `src/app/[locale]/transactions/components/transaction-list-server/TransactionListServer.tsx` | tsx | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-list-skeleton/TransactionListSkeleton.module.scss` | style | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-list-skeleton/TransactionListSkeleton.tsx` | tsx | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-list/TransactionList.module.scss` | style | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-list/TransactionList.test.tsx` | test | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-list/TransactionList.tsx` | tsx | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-pagination/TransactionPagination.test.tsx` | test | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-pagination/TransactionPagination.tsx` | tsx | @supertool/features | transactions-list | ui |  |
| `src/app/[locale]/transactions/components/transaction-row-actions/TransactionRowActions.module.scss` | style | @supertool/features | transaction-delete | ui |  |
| `src/app/[locale]/transactions/components/transaction-row-actions/TransactionRowActions.test.tsx` | test | @supertool/features | transaction-delete | ui |  |
| `src/app/[locale]/transactions/components/transaction-row-actions/TransactionRowActions.tsx` | tsx | @supertool/features | transaction-delete | ui |  |
| `src/app/[locale]/transactions/components/transaction-row-actions/hooks/use-delete-transaction.ts` | ts | @supertool/features | transaction-delete | ui |  |
| `src/app/[locale]/transactions/constants.ts` | ts | @supertool/entities | transaction | model | list URL contract; 5 consumers in 3 slices |
| `src/app/[locale]/transactions/constants/currency-option-list.test.ts` | test | @supertool/config | — | api-limits | moved next to the kept copy in 04b (T-110) |
| `src/app/[locale]/transactions/constants/currency-option-list.ts` | ts | — | — | deleted | duplicate, deleted in 04b |
| `src/app/[locale]/transactions/constants/transaction-form-schema.test.ts` | test | @supertool/features | transaction-form | model |  |
| `src/app/[locale]/transactions/constants/transaction-form-schema.ts` | ts | @supertool/features | transaction-form | model |  |
| `src/app/[locale]/transactions/import/components/import-page-content/ImportPageContent.module.scss` | style | @supertool/features | transactions-import | ui |  |
| `src/app/[locale]/transactions/import/components/import-page-content/ImportPageContent.test.tsx` | test | @supertool/features | transactions-import | ui |  |
| `src/app/[locale]/transactions/import/components/import-page-content/ImportPageContent.tsx` | tsx | @supertool/features | transactions-import | ui |  |
| `src/app/[locale]/transactions/import/components/import-result-panel/ImportResultPanel.module.scss` | style | @supertool/features | transactions-import | ui |  |
| `src/app/[locale]/transactions/import/components/import-result-panel/ImportResultPanel.test.tsx` | test | @supertool/features | transactions-import | ui |  |
| `src/app/[locale]/transactions/import/components/import-result-panel/ImportResultPanel.tsx` | tsx | @supertool/features | transactions-import | ui |  |
| `src/app/[locale]/transactions/import/page.module.scss` | style | @supertool/surfaces | transactions | ui |  |
| `src/app/[locale]/transactions/import/page.tsx` | tsx | apps/money-tracker | — | route | thin; body → surfaces/transactions/ui |
| `src/app/[locale]/transactions/new/page.module.scss` | style | @supertool/surfaces | transactions | ui |  |
| `src/app/[locale]/transactions/new/page.tsx` | tsx | apps/money-tracker | — | route | thin; body → surfaces/transactions/ui |
| `src/app/[locale]/transactions/page.module.scss` | style | @supertool/surfaces | transactions | ui |  |
| `src/app/[locale]/transactions/page.tsx` | tsx | apps/money-tracker | — | route | thin; body → surfaces/transactions/ui |
| `src/app/[locale]/transactions/utils/build-transaction-request-body.ts` | ts | @supertool/features | transaction-form | model |  |
| `src/app/[locale]/transactions/utils/build-transactions-redirect-query.ts` | ts | @supertool/entities | transaction | model | 3 slices use it |
| `src/app/[locale]/transactions/utils/build-transactions-suspense-key.ts` | ts | @supertool/features | transactions-list | model |  |
| `src/app/[locale]/transactions/utils/check-has-active-filters.test.ts` | test | @supertool/features | transactions-list | model |  |
| `src/app/[locale]/transactions/utils/check-has-active-filters.ts` | ts | @supertool/features | transactions-list | model |  |
| `src/app/[locale]/transactions/utils/format-transaction-date.test.ts` | test | @supertool/entities | transaction | lib | 3 slices use it |
| `src/app/[locale]/transactions/utils/format-transaction-date.ts` | ts | @supertool/entities | transaction | lib | 3 slices use it |
| `src/app/[locale]/transactions/utils/get-category-label.ts` | ts | @supertool/entities | category | model | 3 slices use it |
| `src/app/[locale]/transactions/utils/get-next-calendar-date.test.ts` | test | @supertool/core | — | primitives/date |  |
| `src/app/[locale]/transactions/utils/get-next-calendar-date.ts` | ts | @supertool/core | — | primitives/date |  |
| `src/app/[locale]/transactions/utils/get-today-date.test.ts` | test | @supertool/core | — | primitives/date |  |
| `src/app/[locale]/transactions/utils/get-today-date.ts` | ts | @supertool/core | — | primitives/date |  |
| `src/app/[locale]/transactions/utils/group-transaction-list-by-date.test.ts` | test | @supertool/features | transactions-list | model | one consumer; rule of two |
| `src/app/[locale]/transactions/utils/group-transaction-list-by-date.ts` | ts | @supertool/features | transactions-list | model | one consumer; rule of two |
| `src/app/[locale]/transactions/utils/normalize-amount.test.ts` | test | @supertool/core | — | primitives/money |  |
| `src/app/[locale]/transactions/utils/normalize-amount.ts` | ts | @supertool/core | — | primitives/money |  |
| `src/app/[locale]/transactions/utils/parse-transactions-search-params.test.ts` | test | @supertool/features | transactions-list | model |  |
| `src/app/[locale]/transactions/utils/parse-transactions-search-params.ts` | ts | @supertool/features | transactions-list | model |  |
| `src/app/[locale]/transactions/utils/redirect-after-transaction-delete.ts` | ts | @supertool/features | transaction-delete | api |  |
| `src/app/[locale]/transactions/utils/redirect-to-transaction-month.ts` | ts | @supertool/features | transaction-form | api |  |
| `src/components/bulk-delete/BulkDeleteActionBar.module.scss` | style | @supertool/features | bulk-delete | ui |  |
| `src/components/bulk-delete/BulkDeleteActionBar.test.tsx` | test | @supertool/features | bulk-delete | ui |  |
| `src/components/bulk-delete/BulkDeleteActionBar.tsx` | tsx | @supertool/features | bulk-delete | ui |  |
| `src/components/bulk-delete/BulkDeleteConfirmDialog.tsx` | tsx | @supertool/features | bulk-delete | ui |  |
| `src/components/bulk-delete/BulkDeleteContext.ts` | ts | @supertool/features | bulk-delete | ui |  |
| `src/components/bulk-delete/BulkDeleteProvider.test.tsx` | test | @supertool/features | bulk-delete | ui |  |
| `src/components/bulk-delete/BulkDeleteProvider.tsx` | tsx | @supertool/features | bulk-delete | ui |  |
| `src/components/bulk-delete/TransactionSelectCheckbox.tsx` | tsx | @supertool/features | bulk-delete | ui |  |
| `src/components/bulk-delete/hooks/use-bar-message.ts` | ts | @supertool/features | bulk-delete | ui |  |
| `src/components/bulk-delete/hooks/use-bulk-delete.ts` | ts | @supertool/features | bulk-delete | ui |  |
| `src/components/bulk-delete/hooks/use-transaction-selection.test.ts` | test | @supertool/features | bulk-delete | ui |  |
| `src/components/bulk-delete/hooks/use-transaction-selection.ts` | ts | @supertool/features | bulk-delete | ui |  |
| `src/components/bulk-delete/types.ts` | ts | @supertool/features | bulk-delete | model |  |
| `src/components/month-navigator/ChevronIcon.tsx` | tsx | @supertool/features | period-select | ui |  |
| `src/components/month-navigator/MonthNavigator.module.scss` | style | @supertool/features | period-select | ui |  |
| `src/components/month-navigator/MonthNavigator.test.tsx` | test | @supertool/features | period-select | ui |  |
| `src/components/month-navigator/MonthNavigator.tsx` | tsx | @supertool/features | period-select | ui |  |
| `src/components/transaction-import/import-dropzone/ImportDropzone.module.scss` | style | @supertool/features | transactions-import | ui |  |
| `src/components/transaction-import/import-dropzone/ImportDropzone.test.tsx` | test | @supertool/features | transactions-import | ui |  |
| `src/components/transaction-import/import-dropzone/ImportDropzone.tsx` | tsx | @supertool/features | transactions-import | ui |  |
| `src/components/transaction-import/import-dropzone/hooks/use-import-dropzone.ts` | ts | @supertool/features | transactions-import | ui |  |
| `src/components/transaction-import/import-error-panel/ImportErrorPanel.module.scss` | style | @supertool/features | transactions-import | ui |  |
| `src/components/transaction-import/import-error-panel/ImportErrorPanel.test.tsx` | test | @supertool/features | transactions-import | ui |  |
| `src/components/transaction-import/import-error-panel/ImportErrorPanel.tsx` | tsx | @supertool/features | transactions-import | ui |  |
| `src/components/transaction-import/import-preview-panel/ImportPreviewPanel.module.scss` | style | @supertool/features | transactions-import | ui |  |
| `src/components/transaction-import/import-preview-panel/ImportPreviewPanel.test.tsx` | test | @supertool/features | transactions-import | ui |  |
| `src/components/transaction-import/import-preview-panel/ImportPreviewPanel.tsx` | tsx | @supertool/features | transactions-import | ui |  |
| `src/components/transaction-import/near-duplicate-alert/NearDuplicateAlert.module.scss` | style | @supertool/features | transactions-import | ui |  |
| `src/components/transaction-import/near-duplicate-alert/NearDuplicateAlert.tsx` | tsx | @supertool/features | transactions-import | ui |  |
| `src/constants/currency-option-list.ts` | ts | @supertool/config | — | api-limits | next to `CURRENCY_CODE_LIST` (T-110); the duplicate is gone; drop the ui type import |
| `src/constants/routes.ts` | ts | @supertool/config | — | routes |  |
| `src/constants/search-params.ts` | ts | @supertool/entities | period | model | split: period/date params here, page/type params → entities/transaction/model |
| `src/constants/transaction.ts` | ts | @supertool/entities | transaction | model |  |
| `src/env.ts` | ts | — | — | deleted | its only importer was `next.config.ts`, which keeps the parse (T-48); `adapter-env` has its own, without a default |
| `src/global.d.ts` | ts | apps/money-tracker | — | config | stays |
| `src/hooks/use-import-flow.ts` | ts | @supertool/features | transactions-import | ui | also used by onboarding → slot composition |
| `src/i18n/constants/localization-messages-file-name-by-namespace.ts` | ts | apps/money-tracker | — | config | stays: namespace → message file map is tool config |
| `src/i18n/request.ts` | ts | @supertool/app-shell | — | i18n | request-config factory; app keeps a thin entry for the next-intl plugin |
| `src/i18n/utils/get-messages-by-locale.ts` | ts | @supertool/app-shell | — | i18n | loader factory; the dynamic import of messages stays in the app |
| `src/proxy.ts` | ts | @supertool/app-shell | — | proxy | factory in app-shell; app keeps a thin proxy.ts entry; the session-cookie check is in `adapter-auth` |
| `src/types/transaction-export.ts` | ts | @supertool/features | transactions-export | model |  |
| `src/types/transaction-import.ts` | ts | @supertool/features | transactions-import | model |  |
| `src/utils/format-amount.test.ts` | test | @supertool/core | — | primitives/money | 9 consumers in 3 slices |
| `src/utils/format-amount.ts` | ts | @supertool/core | — | primitives/money | 9 consumers in 3 slices |
| `src/utils/format-period-label.ts` | ts | @supertool/entities | period | model |  |
| `src/utils/normalize-search-param.ts` | ts | @supertool/core | — | primitives/search-params |  |
| `src/utils/parse-dashboard-search-params.test.ts` | test | @supertool/features | analytics | model |  |
| `src/utils/parse-dashboard-search-params.ts` | ts | @supertool/features | analytics | model |  |
| `src/utils/period.test.ts` | test | @supertool/entities | period | model |  |
| `src/utils/period.ts` | ts | @supertool/entities | period | model |  |
| `src/utils/resolve-default-period.test.ts` | test | @supertool/entities | period | api | reads the backend port |
| `src/utils/resolve-default-period.ts` | ts | @supertool/entities | period | api | reads the backend port |
| `src/utils/resolve-onboarded-profile.test.ts` | test | @supertool/app-shell | — | guards | route guard: fetch profile + redirect |
| `src/utils/resolve-onboarded-profile.ts` | ts | @supertool/app-shell | — | guards | route guard: fetch profile + redirect |
| `src/utils/transaction-import/check-import-file.test.ts` | test | @supertool/features | transactions-import | model |  |
| `src/utils/transaction-import/check-import-file.ts` | ts | @supertool/features | transactions-import | model |  |
| `src/utils/transaction-import/format-file-size.test.ts` | test | @supertool/features | transactions-import | model |  |
| `src/utils/transaction-import/format-file-size.ts` | ts | @supertool/features | transactions-import | model |  |
| `src/utils/transaction-import/get-checked-import-file.ts` | ts | @supertool/features | transactions-import | model |  |
| `src/utils/transaction-import/get-import-file.ts` | ts | @supertool/features | transactions-import | model |  |
| `src/utils/transaction-import/prepare-import-error-state.ts` | ts | @supertool/features | transactions-import | model |  |
| `src/utils/transaction-import/revalidate-import-targets.ts` | ts | @supertool/features | transactions-import | api |  |
| `src/utils/use-debounced-callback.test.ts` | test | @supertool/lib | — | debounce |  |
| `src/utils/use-debounced-callback.ts` | ts | @supertool/lib | — | debounce |  |
| `tsconfig.json` | json | apps/money-tracker | — | config | stays |
| `vitest.config.ts` | ts | apps/money-tracker | — | config | stays |

### `apps/storybook` (35 files)

| Source file | Kind | Target package | Slice | Segment | Note |
| --- | --- | --- | --- | --- | --- |
| `.oxlintrc.json` | json | apps/storybook | — | tooling app | stays; outside the stack |
| `.storybook/main.ts` | ts | apps/storybook | — | tooling app | stays; outside the stack |
| `.storybook/preview.ts` | ts | apps/storybook | — | tooling app | stays; outside the stack |
| `package.json` | json | apps/storybook | — | tooling app | stays; outside the stack |
| `src/global.d.ts` | ts | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/Accordion.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/Alert.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/AlertDialog.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/AspectRatio.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/Avatar.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/Badge.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/Breadcrumb.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/Button.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/Card.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/Checkbox.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/Combobox.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/Dialog.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/DropdownMenu.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/ErrorState.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/Field.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/Input.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/Label.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/Pagination.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/RadioGroup.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/Select.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/Separator.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/SignInForm.stories.tsx` | story | apps/storybook | — | stories | stays; imports features/auth/ui after the move |
| `src/stories/SignUpForm.stories.tsx` | story | apps/storybook | — | stories | stays; imports features/auth/ui after the move |
| `src/stories/Skeleton.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/Table.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/TimePicker.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/Toaster.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/Typography.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `src/stories/UnderlineLink.stories.tsx` | story | apps/storybook | — | tooling app | stays; outside the stack |
| `tsconfig.json` | json | apps/storybook | — | tooling app | stays; outside the stack |

### `packages/shell` (32 files)

| Source file | Kind | Target package | Slice | Segment | Note |
| --- | --- | --- | --- | --- | --- |
| `.oxlintrc.json` | json | @supertool/widgets (new) | — | package config | dissolved into the new widgets package |
| `package.json` | json | @supertool/widgets (new) | — | package config | dissolved into the new widgets package |
| `src/components/app-shell/AppShell.module.scss` | style | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/app-shell/AppShell.test.tsx` | test | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/app-shell/AppShell.tsx` | tsx | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/app-shell/AppTopbar.module.scss` | style | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/app-shell/AppTopbar.tsx` | tsx | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/app-shell/types.ts` | ts | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/app-shell/use-drawer-escape-close.ts` | ts | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/app-shell/use-drawer-modal.ts` | ts | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/app-sidebar/AppSidebar.module.scss` | style | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/app-sidebar/AppSidebar.test.tsx` | test | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/app-sidebar/AppSidebar.tsx` | tsx | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/app-sidebar/SidebarNavLink.tsx` | tsx | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/app-sidebar/nav-active-state.ts` | ts | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/app-sidebar/use-active-submenu.ts` | ts | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/locale-switcher/LocaleSwitcher.test.tsx` | test | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/locale-switcher/LocaleSwitcher.tsx` | tsx | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/sidebar-provider/SidebarProvider.tsx` | tsx | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/theme-switcher/ThemeSwitcher.module.scss` | style | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/theme-switcher/ThemeSwitcher.test.tsx` | test | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/theme-switcher/ThemeSwitcher.tsx` | tsx | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/theme-switcher/constants.ts` | ts | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/tool-nav/ToolNav.module.scss` | style | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/tool-nav/ToolNav.tsx` | tsx | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/user-menu/UserMenu.test.tsx` | test | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/user-menu/UserMenu.tsx` | tsx | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/user-menu/use-locale-radio.ts` | ts | @supertool/widgets (new) | app-frame | ui |  |
| `src/components/user-menu/use-theme-radio.ts` | ts | @supertool/widgets (new) | app-frame | ui |  |
| `src/global.d.ts` | ts | @supertool/widgets (new) | — | package config | dissolved into the new widgets package |
| `tsconfig.json` | json | @supertool/widgets (new) | — | package config | dissolved into the new widgets package |
| `vitest.config.ts` | ts | @supertool/widgets (new) | — | package config | dissolved into the new widgets package |

### `packages/widgets` (18 files)

| Source file | Kind | Target package | Slice | Segment | Note |
| --- | --- | --- | --- | --- | --- |
| `.oxlintrc.json` | json | — | — | package config | legacy package deleted after the auth slice moves |
| `package.json` | json | — | — | package config | legacy package deleted after the auth slice moves |
| `src/auth/auth-client.ts` | ts | @supertool/adapter-auth | — | adapter | better-auth client behind AuthGateway; now `create-auth-gateway.ts` |
| `src/auth/get-auth-error-message-key.test.ts` | test | @supertool/features | auth | model |  |
| `src/auth/get-auth-error-message-key.ts` | ts | @supertool/features | auth | model |  |
| `src/components/change-password-form/ChangePasswordForm.module.scss` | style | @supertool/features | auth | ui |  |
| `src/components/change-password-form/ChangePasswordForm.test.tsx` | test | @supertool/features | auth | ui |  |
| `src/components/change-password-form/ChangePasswordForm.tsx` | tsx | @supertool/features | auth | ui |  |
| `src/components/sign-in-form/SignInForm.module.scss` | style | @supertool/features | auth | ui |  |
| `src/components/sign-in-form/SignInForm.test.tsx` | test | @supertool/features | auth | ui |  |
| `src/components/sign-in-form/SignInForm.tsx` | tsx | @supertool/features | auth | ui |  |
| `src/components/sign-up-form/SignUpForm.module.scss` | style | @supertool/features | auth | ui |  |
| `src/components/sign-up-form/SignUpForm.test.tsx` | test | @supertool/features | auth | ui |  |
| `src/components/sign-up-form/SignUpForm.tsx` | tsx | @supertool/features | auth | ui |  |
| `src/constants/auth-form-schema.ts` | ts | @supertool/features | auth | model |  |
| `src/global.d.ts` | ts | — | — | package config | legacy package deleted after the auth slice moves |
| `tsconfig.json` | json | — | — | package config | legacy package deleted after the auth slice moves |
| `vitest.config.ts` | ts | — | — | package config | legacy package deleted after the auth slice moves |

### `packages/ui` (102 files)

| Source file | Kind | Target package | Slice | Segment | Note |
| --- | --- | --- | --- | --- | --- |
| `.oxlintrc.json` | json | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `package.json` | json | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/alert/Alert.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/alert/Alert.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/alert/Alert.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/aspect-ratio/AspectRatio.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/aspect-ratio/AspectRatio.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/aspect-ratio/AspectRatio.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/avatar/Avatar.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/avatar/Avatar.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/avatar/Avatar.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/badge/Badge.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/badge/Badge.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/badge/Badge.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/button/Button.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/button/Button.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/button/Button.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/checkbox/Checkbox.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/checkbox/Checkbox.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/checkbox/Checkbox.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/input/Input.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/input/Input.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/input/Input.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/label/Label.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/label/Label.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/label/Label.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/radio-group/RadioGroup.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/radio-group/RadioGroup.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/radio-group/RadioGroup.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/select/Select.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/select/Select.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/select/Select.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/separator/Separator.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/separator/Separator.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/separator/Separator.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/skeleton/Skeleton.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/skeleton/Skeleton.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/skeleton/Skeleton.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/time-picker/TimePicker.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/time-picker/TimePicker.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/time-picker/TimePicker.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/typography/Typography.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/typography/Typography.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/typography/Typography.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/underline-link/UnderlineLink.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/underline-link/UnderlineLink.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/atoms/underline-link/UnderlineLink.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/accordion/Accordion.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/accordion/Accordion.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/accordion/Accordion.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/alert-dialog/AlertDialog.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/alert-dialog/AlertDialog.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/alert-dialog/AlertDialog.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/breadcrumb/Breadcrumb.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/breadcrumb/Breadcrumb.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/breadcrumb/Breadcrumb.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/card/Card.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/card/Card.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/card/Card.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/combobox/Combobox.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/combobox/Combobox.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/combobox/Combobox.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/combobox/hooks/use-combobox-highlight.ts` | ts | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/combobox/hooks/use-combobox-ids.ts` | ts | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/combobox/hooks/use-combobox-keyboard.ts` | ts | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/combobox/hooks/use-combobox-search.ts` | ts | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/dialog/Dialog.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/dialog/Dialog.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/dialog/Dialog.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/dropdown-menu/DropdownMenu.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/dropdown-menu/DropdownMenu.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/dropdown-menu/DropdownMenu.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/error-state/ErrorState.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/error-state/ErrorState.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/error-state/ErrorState.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/field/Field.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/field/Field.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/field/Field.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/pagination/Pagination.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/pagination/Pagination.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/pagination/Pagination.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/table/Table.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/table/Table.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/table/Table.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/toaster/Toaster.module.scss` | style | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/toaster/Toaster.test.tsx` | test | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/toaster/Toaster.tsx` | tsx | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/components/molecules/toaster/toast.ts` | ts | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/global.d.ts` | ts | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/lib/utils.ts` | ts | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/styles/_breakpoints.scss` | scss | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/styles/_mixins.scss` | scss | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/styles/_normalize.scss` | scss | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/styles/index.scss` | scss | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/styles/tokens/fonts.scss` | scss | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/styles/tokens/index.scss` | scss | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/styles/tokens/metrics.scss` | scss | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/styles/tokens/palette.scss` | scss | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/styles/tokens/shadows.scss` | scss | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `src/styles/tokens/theme.scss` | scss | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `tsconfig.json` | json | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |
| `vitest.config.ts` | ts | @supertool/ui | — | ui | git mv packages/ui → packages/shared/ui; same relative path |

### `packages/shared` (45 files)

| Source file | Kind | Target package | Slice | Segment | Note |
| --- | --- | --- | --- | --- | --- |
| `.oxlintrc.json` | json | — | — | package config | package split into shared/{core,config,lib} |
| `openapi-ts.config.ts` | ts | @supertool/adapter-backend-api | — | package config | output split: types → core, SDK → adapter |
| `package.json` | json | — | — | package config | package split into shared/{core,config,lib} |
| `src/constants/analytics.ts` | ts | @supertool/config | — | api-limits | shared with apps/api (T-44) |
| `src/constants/currency.ts` | ts | @supertool/config | — | api-limits | shared with apps/api (T-44) |
| `src/constants/error-codes.ts` | ts | @supertool/core | — | app-error | AppError needs it; core imports nothing |
| `src/constants/http-status-code.ts` | ts | @supertool/core | — | app-error |  |
| `src/constants/i18n-namespace.ts` | ts | @supertool/config | — | i18n | split per owner when namespaces move (see i18n section) |
| `src/constants/locales.ts` | ts | @supertool/config | — | i18n |  |
| `src/constants/pagination.ts` | ts | @supertool/config | — | api-limits | shared with apps/api (T-44) |
| `src/constants/tools.ts` | ts | @supertool/config | — | tools-registry |  |
| `src/constants/transaction-bulk.ts` | ts | @supertool/config | — | api-limits | shared with apps/api (T-44) |
| `src/constants/transaction-export.ts` | ts | @supertool/config | — | api-limits | shared with apps/api (T-44) |
| `src/constants/transaction-import.ts` | ts | @supertool/config | — | api-limits | shared with apps/api (T-44) |
| `src/constants/transaction-search.ts` | ts | @supertool/config | — | api-limits | shared with apps/api (T-44) |
| `src/constants/transaction-sort.ts` | ts | @supertool/config | — | api-limits | shared with apps/api (T-44) |
| `src/constants/transaction-validation.spec.ts` | test | @supertool/core | — | primitives/date | as `calendar-date.test.ts` (T-111) |
| `src/constants/transaction-validation.ts` | ts | @supertool/config, @supertool/core | — | api-limits, primitives/date | split (T-111): the amount pattern stays in `config`, the calendar-date pattern and functions go to `core` |
| `src/constants/validation.ts` | ts | @supertool/config | — | api-limits | shared with apps/api (T-44) |
| `src/generated/client.gen.ts` | ts | @supertool/adapter-backend-api | — | generated | T-16: SDK + fetch client |
| `src/generated/client/client.gen.ts` | ts | @supertool/adapter-backend-api | — | generated | T-16: SDK + fetch client |
| `src/generated/client/index.ts` | ts | @supertool/adapter-backend-api | — | generated | T-16: SDK + fetch client |
| `src/generated/client/types.gen.ts` | ts | @supertool/adapter-backend-api | — | generated | T-16: SDK + fetch client |
| `src/generated/client/utils.gen.ts` | ts | @supertool/adapter-backend-api | — | generated | T-16: SDK + fetch client |
| `src/generated/core/auth.gen.ts` | ts | @supertool/adapter-backend-api | — | generated | T-16: SDK + fetch client |
| `src/generated/core/bodySerializer.gen.ts` | ts | @supertool/adapter-backend-api | — | generated | T-16: SDK + fetch client |
| `src/generated/core/params.gen.ts` | ts | @supertool/adapter-backend-api | — | generated | T-16: SDK + fetch client |
| `src/generated/core/pathSerializer.gen.ts` | ts | @supertool/adapter-backend-api | — | generated | T-16: SDK + fetch client |
| `src/generated/core/queryKeySerializer.gen.ts` | ts | @supertool/adapter-backend-api | — | generated | T-16: SDK + fetch client |
| `src/generated/core/serverSentEvents.gen.ts` | ts | @supertool/adapter-backend-api | — | generated | T-16: SDK + fetch client |
| `src/generated/core/types.gen.ts` | ts | @supertool/adapter-backend-api | — | generated | T-16: SDK + fetch client |
| `src/generated/core/utils.gen.ts` | ts | @supertool/adapter-backend-api | — | generated | T-16: SDK + fetch client |
| `src/generated/index.ts` | ts | — | — | deleted | barrel; not regenerated |
| `src/generated/sdk.gen.ts` | ts | @supertool/adapter-backend-api | — | generated | T-16: SDK + fetch client |
| `src/generated/types.gen.ts` | ts | @supertool/core | — | api-contract | T-16 |
| `src/types/localization-messages.ts` | ts | @supertool/app-shell | — | i18n | one consumer: the messages loader |
| `src/types/object-values-union.ts` | ts | @supertool/core | — | primitives/utility-types |  |
| `src/utils/full-name.spec.ts` | test | @supertool/core | — | primitives/full-name | also imported by apps/api |
| `src/utils/full-name.ts` | ts | @supertool/core | — | primitives/full-name | also imported by apps/api |
| `src/utils/noop.ts` | ts | — | — | deleted | used by three shell tests only |
| `src/utils/with-cache.ts` | ts | @supertool/core | — | primitives/with-cache | one consumer: the messages loader |
| `tsconfig.build.json` | json | — | — | package config | package split into shared/{core,config,lib} |
| `tsconfig.generated.json` | json | — | — | package config | package split into shared/{core,config,lib} |
| `tsconfig.json` | json | — | — | package config | package split into shared/{core,config,lib} |
| `vitest.config.ts` | ts | — | — | package config | package split into shared/{core,config,lib} |

### `packages/next-shared` (15 files)

| Source file | Kind | Target package | Slice | Segment | Note |
| --- | --- | --- | --- | --- | --- |
| `.oxlintrc.json` | json | — | — | package config | package dissolved |
| `package.json` | json | — | — | package config | package dissolved |
| `src/client/create-browser-api-client.test.ts` | test | — | — | deleted | dead code: no importer outside its own test |
| `src/client/create-browser-api-client.ts` | ts | — | — | deleted | dead code: no importer outside its own test |
| `src/client/create-server-api-client.test.ts` | test | @supertool/adapter-backend-api | — | adapter | env + cookie header arrive as factory params |
| `src/client/create-server-api-client.ts` | ts | @supertool/adapter-backend-api | — | adapter | env + cookie header arrive as factory params |
| `src/i18n/navigation/NavigationLink.tsx` | tsx | @supertool/lib | — | i18n-navigation | the only Next-importing part of lib (T-45) |
| `src/i18n/navigation/navigation.ts` | ts | @supertool/lib | — | i18n-navigation | the only Next-importing part of lib (T-45) |
| `src/i18n/routing.test.ts` | test | @supertool/lib | — | i18n-navigation | the only Next-importing part of lib (T-45) |
| `src/i18n/routing.ts` | ts | @supertool/lib | — | i18n-navigation | the only Next-importing part of lib (T-45) |
| `src/i18n/utils/get-translation-message-fallback.ts` | ts | @supertool/app-shell | — | i18n | console.error → ErrorReporter |
| `src/i18n/utils/on-translate-error.ts` | ts | @supertool/app-shell | — | i18n | console.error → ErrorReporter; now `create-translate-error-handler.ts` |
| `src/types/action-state.ts` | ts | @supertool/lib | — | action-state |  |
| `tsconfig.json` | json | — | — | package config | package dissolved |
| `vitest.config.ts` | ts | — | — | package config | package dissolved |

