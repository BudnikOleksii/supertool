# packages/surfaces — `@supertool/surfaces`

The screens: one slice per screen group (architecture doc §4), one public `ui` entry per route. A surface decides what is on the screen, lays it out and connects the slices of `packages/features`. It has only `ui/` and `lib/`, holds no state, calls no port and reads no data (`surfaces-boundaries/no-state-no-transport`). Source package: no build, no `exports` map, no barrel file.

## Commands

```bash
pnpm turbo run test --filter=@supertool/surfaces --force    # vitest + jsdom
pnpm --filter @supertool/surfaces type-check
pnpm --filter @supertool/surfaces lint
```

## Layout

- `auth/`: `ui/SignInScreen` (takes `fetchLocaleAction`; after a sign-in it opens the home page in the saved language with a hard navigation), `ui/SignUpScreen` (after a sign-up it opens `successPath`, the choice of the tool). Spec: `docs/specs/auth/spec.md`. The example of a screen whose slice reports back: the function `onSuccess` cannot cross from a server component into a client component, so a small client component in the private directory of the screen (`ui/sign-in-screen/SignInFormSection`) passes it.
- `categories/`: `ui/CategoriesScreen` (the tree; takes `categoriesApi`, `deleteCategoryAction`), `ui/CategoryNewScreen` and `ui/CategoryEditScreen` (the form, or a message when the categories cannot be read; the page loader reads them and sends an unknown category back to the list). Spec: `docs/specs/categories/spec.md`. The example of a part that two screens share: `ui/category-form-layout/`.
- `dashboard/`: `ui/DashboardScreen` (the link to the form of a new transaction, the filters and the six cards, each in its own `<Suspense>`; takes `analyticsApi`, `transactionsApi` and the range the page loader resolved). Spec: `docs/specs/dashboard/spec.md`.
- `diary/`: `ui/DiaryScreen` (the start page of Health and Food, with one day of the food diary). Specs: `docs/specs/diary/spec.md`, `docs/specs/food-diary/spec.md`.
- `week/`: `ui/WeekScreen` (a week of the food diary). Spec: `docs/specs/food-diary/spec.md`.
- `dishes/`: `ui/DishesScreen`. Spec: `docs/specs/dishes/spec.md`.
- `recipes/`: `ui/RecipesScreen`, `ui/RecipeNewScreen`, `ui/RecipeScreen` (the recipe, or why it cannot be read; fills `renderActions` with the link to the form and `recipe-delete`), `ui/RecipeEditScreen`, `ui/RecipeNotFoundScreen` (rendered by `not-found.tsx` of the route). Spec: `docs/specs/recipes/spec.md`.
- `error/`: `ui/ErrorScreen` (what a page shows when it throws while it renders; takes `onRetry`). `error.tsx` of the app renders it, so it is a client component, the one exception to "no `'use client'` on a screen". Spec: `docs/specs/navigation/spec.md`.
- `landing/`: `ui/LandingScreen` (the public page of the product; its sections are private in `ui/landing-screen/`) and `ui/LandingFooter`, which the root layout gives to the frame (`AppFrame` of `app-shell`), because a footer inside `<main>` is no landmark (T-150). No spec of its own: it is static; the footer is in `docs/specs/navigation/spec.md`. The loader of the page `/` redirects a signed-in user before the screen renders. The example of a screen that takes the full width of `<main>`: a negative margin of `--page-padding-*`.
- `onboarding/`: `ui/OnboardingScreen` (the step that is open; the page loader decides which one, and redirects). Spec: `docs/specs/onboarding/spec.md`. The example of a slot: `ui/onboarding-screen/CategoriesStepWithImport`, a client component without state, gives `ImportFlow` to `CategoriesStep`, which keeps the state.
- `recurring-transactions/`: `ui/RecurringTransactionsScreen` (the link to a new rule, the status filter and the list; takes `recurringTransactionsApi`; fills `renderRowActions` with `recurring-transaction-manage`, `renderSelectionArea` and `renderSelect` with `bulk-delete`, whose `BulkDeleteNotice` wraps the `Suspense` boundary with the status as its key, and `renderPagination` with `TransactionPagination`, and uses `TransactionListSkeleton`, both of `transactions-list`), `ui/RecurringTransactionNewScreen` and `ui/RecurringTransactionEditScreen` (the form, or why it cannot open; an unknown rule gets a message and a link to the list). `ui/read-failure-alert/` is private to the two form screens. Spec: `docs/specs/recurring-transactions/spec.md`.
- `settings/`: `ui/SettingsScreen` (the profile, the password and the danger zone, one card each; takes `profile`, `updateProfileAction`, `deleteAccountAction` and `hasCurrency`, which is false in Health and Food). Spec: `docs/specs/settings/spec.md`. The example of a screen that only lays out slices and forwards data and actions.
- `transactions/`: `ui/TransactionsScreen` (the list; fills the three slots of `TransactionListServer` with `bulk-delete` and `transaction-delete`), `ui/TransactionNewScreen` and `ui/TransactionEditScreen` (the form, or why it cannot open; the private `ui/transaction-new-screen/LastReadableContent` keeps the form of a new transaction when the refresh after a save cannot read its data), `ui/TransactionsImportScreen`, `ui/TransactionsByCategoryScreen` (the totals), `ui/CategoryTransactionsScreen` (one category; fills the slots of `CategoryDetailList`). On both lists `BulkDeleteNotice` of `bulk-delete` wraps the `Suspense` boundary; its key is the view without the page, so the message outlives a change of the page only. The three list screens and `RecurringTransactionsScreen` mount `LatestQueryProvider` of `@supertool/lib` around their content, because the month, the switch "All months", the filters and the pagination write one address. `ui/read-failure-alert/` is private to the two form screens. Specs: `docs/specs/transactions/spec.md`, `docs/specs/import-export/spec.md`. The example of a screen that fills slots with server functions and keeps a `Suspense` boundary with its key.

## The route and the screen

| The route                                                                                         | The screen gets                                                      |
| ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `page.tsx`: `params`, `searchParams`, `setRequestLocale`                                          | the locale, only when it needs it                                    |
| the page loader in `@supertool/app-shell/src/page-loaders/`: the guard                            | the profile                                                          |
| the page loader: the server ports                                                                 | the port that a feature below reads with, as a prop it only forwards |
| the page loader: the search params, a read that decides about a redirect or that the screen shows | the result                                                           |
| `page.tsx`: the actions bound in `@supertool/app-shell/src/server-actions/`                       | each one as a prop `<verb><Noun>Action`                              |

`apps/money-tracker/src/app/[locale]/transactions/new/page.tsx` is the example. A page that needs only the guard and the ports calls them itself and has no loader (`settings/page.tsx`). A screen never imports `app-shell`.

## Add a surface

1. `git mv` the parts of the route directory: `page.module.scss` → `ui/<Name>Screen.module.scss`, a component of one screen → `ui/<name>-screen/`, its tests along with it. A directory that several screens share has a name of its own and stays private to the segment.
2. Write `ui/<Name>Screen.tsx` with the JSX of the page, and leave the page with the left column of the table above. `<Suspense>` boundaries and their keys move with the JSX.
3. A screen that awaits nothing is a synchronous server component with `useTranslations`: Testing Library can render it. An `async` one uses `getTranslations`. No `'use client'` on a screen.
4. Put the messages, in both locales, into one namespace for the surface, `<surface>Surface` in `<surface>-surface.json` (T-147), with one section per screen when it has several: ``useTranslations(`${I18N_NAMESPACE.authSurface}.signIn`)``. The steps are in "Message keys" of [feature-slices.md](../../docs/ai/knowledge/feature-slices.md). Rebuild `config` after a new namespace.
5. Write a test per screen (below) and add the surface to "Layout".
6. Declare a package of `dependencies` with its first import, for example `@supertool/entities`. `apps/money-tracker` has this package already. `next.config.ts` needs no `transpilePackages`, because Turbopack transpiles workspace packages by itself.
7. Compare every state with `main`: [docs/ai/knowledge/visual-qa.md](../../docs/ai/knowledge/visual-qa.md).

## Rules

- A surface never imports another surface. From an `api` segment it imports types only.
- `Link`, `redirect`, `usePathname` and `useRouter` come from `@supertool/lib/src/i18n-navigation/`; the lint config rejects the ones of `next/navigation`.
- **Tests.** One per public entry: the right slices in the right places, each prop reaches its slice, and what the screen does when a slice reports back. The slices are rendered for real, with the fakes of `@supertool/port-fakes` and `vi.fn` actions at the edges; do not repeat the tests of a slice. Mock `@supertool/lib/src/i18n-navigation/navigation`, which Vitest cannot resolve. A slice that calls `usePorts()` gets its fakes from a mock of `ports-context`, as in `SignInScreen.test.tsx`: this layer may not import the context, not in a test either (`package-boundaries/shared-subpaths`). A wrapper that two tests share is in `ui/test-support/` and imports no test tool.
- **A slice that is an async server component** suspends in Testing Library. `react-dom/static` renders it to HTML (`DashboardScreen.test.tsx`). When the test has to click, a mock wraps the real component with `use` (`CategoriesScreen.test.tsx`). When the test checks what a slice was asked for, `await act(async () => render(…))` is enough; React warns about it and calls the slice more than once, so assert the arguments of a read, never their count (`TransactionsScreen.test.tsx`; it also shows how to test the key of a `Suspense` boundary with `startTransition`).
- **Headings.** A screen renders exactly one `h1`, its title: `CardTitle tag="h1"` or `Typography tag="h1"`. The tag does not change the look. A heading below the title starts at `h2` and skips no level, also in an empty or an error state, and an amount of money is never a heading: a `Typography` of a title variant needs a `tag`. The route sets the title of the document. `apps/e2e/src/specs/page-structure.spec.ts` checks the title, the only `h1` and the levels.
- No suppression and no architecture limit above zero in this package.
