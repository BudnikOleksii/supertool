# Target architecture (supertool frontend)

> **Status: approved at the ARCH-01 human gate (2026-12-20).** The decisions taken in that interview are T-40 … T-56 in [`docs/modernization/decisions.md`](../modernization/decisions.md); each section names the decision it rests on. The file-by-file mapping and the vendor greps are in [inventory.md](inventory.md). Every wave of [§12](#12-waves) has landed (ARCH-10, 2026-12-26): the document describes the code as it is.

This document applies decision T-06 (FSD layers as workspace packages + a Ports & Adapters wing, server-first, no barrel files, enforced by lint) to supertool. It is the pattern authority for the frontend. The NestJS API keeps its own layering (T-24) and is covered only by the lint rules in [§14](#14-lint-rules-arch-02-and-arch-11).

Scale that the design is sized for: two tool apps (`apps/money-tracker` and `apps/health-and-food`), more tools later, one API, local-only runtime, one human and several agents as contributors. pdfaid is the example of the pattern (T-19); where its scale-driven machinery buys nothing here, this document leaves it out and says so in [§13](#13-deviations).

## 1. Layers and package map

Seven layers stacked vertically, plus one wing outside the stack. A layer imports only layers below it. Two slices of the same layer never import each other.

```txt
apps/money-tracker                 thin tool app: route files, tool config, messages
apps/health-and-food               thin tool app: route files, tool config, messages
│
packages/
├── app-shell/      @supertool/app-shell       providers, composition roots, proxy, i18n mechanics, guards, page loaders
├── surfaces/       @supertool/surfaces        one slice per screen group; composes widgets + features
├── widgets/        @supertool/widgets         composite blocks shared by several surfaces
├── features/       @supertool/features        one slice per user scenario
├── entities/       @supertool/entities        one slice per domain concept
├── shared/                                    the shared layer: one package per segment
│   ├── ui/         @supertool/ui              design-system components, tokens
│   ├── lib/        @supertool/lib             strict-context, ports-context, action-state, i18n-navigation, debounce, focus-after-pending, search-field, search-param
│   ├── config/     @supertool/config          constants, routes, tools registry, API limits
│   └── core/       @supertool/core            ports, app-error, primitives, api-contract
│
├── adapters/                                  the wing: one package per vendor
│   ├── env/              @supertool/adapter-env              the only reader of process.env
│   ├── backend-api/      @supertool/adapter-backend-api      hey-api SDK + fetch client (T-16)
│   ├── auth/             @supertool/adapter-auth             better-auth client + session cookie
│   └── error-reporter/   @supertool/adapter-error-reporter   console sink (T-46)
│
└── tooling, outside the stack
    ├── lint-config/  stylelint-config/  typescript-config/
    ├── port-fakes/   @supertool/port-fakes    typed fakes of every port, test data, prepareDeferred, ErrorCatcher; test-only (T-52)
    └── (apps/storybook, apps/e2e are tooling apps)
```

| Package | Holds | Does not hold |
| --- | --- | --- |
| `apps/<tool>` | `app/**` route files, `proxy.ts` and `i18n/request.ts` entries, `tool.config.ts`, `messages/`, `next.config.ts` | Components, hooks, server actions, utilities |
| `@supertool/app-shell` | Provider tree, composition roots (`createServerPorts`, `getServerPorts`, `PortsProvider`, proxy ports), the proxy factory, next-intl request-config factory, route guards, server-action bindings (T-40), document shell and page metadata, the report of a render error (T-151), the page loaders (T-152) | Screens. It never imports `surfaces` |
| `@supertool/surfaces` | Screen composers. Segments `ui` and `lib` only | State, backend calls, business rules |
| `@supertool/widgets` | Blocks that pass all three admission criteria ([§4](#4-slices-of-supertool)). Segments `ui`, `model`, `lib` | An `api` segment, business processes |
| `@supertool/features` | User scenarios. Segments `ui`, `api`, `model`, `lib` | Imports of other features |
| `@supertool/entities` | Domain concepts used by two or more slices: types, pure rules, shared reads, entity UI atoms. Segments `ui`, `api`, `model`, `lib` | Orchestration, mutations, imports of other entities |
| `@supertool/ui` | Presentational components and tokens. The only importer of `@base-ui/*` (T-14) and `sonner` | Domain types, ports, i18n, Next.js |
| `@supertool/lib` | Small single-purpose React/Next libraries without domain knowledge | Domain logic, vendor SDKs |
| `@supertool/config` | Values only: routes, locales, namespaces, tools registry, limits shared with the API | Logic, `process.env` |
| `@supertool/core` | Port interfaces, `AppError`, pure primitives, generated API types | React, Next, any dependency, runtime state |
| `@supertool/adapter-*` | One vendor behind one port | Imports of anything internal except `@supertool/core` |

Package granularity follows purpose, not symmetry: one package per layer where path-based lint rules hold the slice boundaries anyway; one package per `shared` segment because `core` is the entry edge of the adapter wing and must be a package boundary; one package per adapter because that is the one place where `package.json` enforces something lint cannot — the vendor dependency is declared in exactly one manifest.

**More tools later (T-42).** There is one set of layer packages for all tools and a flat slice namespace. Tool-specific values travel as `tool.config.ts` data, not as code forks. `entities/session` and `features/auth` are written with no Money Tracker knowledge, because they are the obvious platform slices. The decision was to be reopened when the first slice of a second tool is planned. The owner looked at it again for Health and Food (concept #458, `docs/product/prds/004-food-diary/prd.md`) and keeps it: the second tool gets no layer packages of its own. Considered and rejected for now: per-tool layer packages (a boundary nobody can cross yet) and tool-prefixed slice names (no enforcement behind the prefix). What differs today is data: `ToolConfig` (name, navigation, whether the tool has an onboarding), the public paths that an app gives to `createProxy()`, and the page after a sign-up. A tool finds the address of another one in `EnvConfig` (T-165).

**Shared with `apps/api` (T-44).** `apps/api` imports constants and helpers from `@supertool/config` and `@supertool/core` — the only two frontend-stack packages it may touch (rule `api-boundaries/shared-imports`). Those two are dual packages: built with `tsc` to `dist`, free of React, with an `exports` map that resolves the one import shape `@supertool/core/src/<path>` to source types and built JavaScript. The map is `"./src/*": { "types": "./src/*.ts", "default": "./dist/*.js" }` (T-110, proven by the ARCH-04 spike). Considered and rejected: a separate `@supertool/contract` package (a second home for the same values) and keeping a slimmed `@supertool/shared` (the old package would never die).

**Nesting.** `pnpm-workspace.yaml` lists `packages/shared/*`: each shared segment is its own workspace package, and `packages/shared` itself is a plain directory.

## 2. Allowed edges

`→` reads "may import". Anything not listed is forbidden. `port-fakes` "in test files only" means `*.test.*` / `*.spec.*` imports and a `devDependency` entry. Each row is expressed twice: as the `dependencies` of the package's `package.json` (pnpm's strict `node_modules` makes an undeclared import unresolvable) and as an entry of the `package-boundaries` lint map.

| From | → To |
| --- | --- |
| `apps/<tool>` | `surfaces`, `app-shell`, `config` |
| `app-shell` | `widgets`, `features`, `entities`, `ui`, `lib`, `config`, `core`, **`adapter-*`** (the only importer), `port-fakes` in test files only (T-52) |
| `surfaces` | `widgets`, `features`, `entities`, `ui`, `lib`, `config`, `core`, `port-fakes` in test files only (T-52) |
| `widgets` | `features`, `entities`, `ui`, `lib`, `config`, `core`, `port-fakes` in test files only (T-52) |
| `features` | `entities`, `ui`, `lib`, `config`, `core`, `port-fakes` in test files only (T-52) |
| `entities` | `ui`, `lib`, `config`, `core`, `port-fakes` in test files only (T-52) |
| `ui` | `core/src/primitives`, `lib/src/strict-context` — nothing else |
| `lib` | `core`, `config` |
| `config` | `core` |
| `core` | nothing |
| `adapter-*` | `core`, plus its own vendor dependencies and `zod` |
| `port-fakes` | `core` |
| `apps/storybook` | `ui`; the `ui` segment of `entities`, `features`, `widgets`; `lib`; `port-fakes` (T-55) |
| `apps/api` | `config`, `core` (T-44, T-71) |
| `apps/e2e` | nothing; may list the apps it starts as `devDependencies` (T-71) |
| tooling (config packages, `scripts/afk`, `scripts/ops`, the repo root) | nothing of the stack; importable by every package (T-71) |

Narrowings that a package edge cannot express and that are therefore sub-path rules:

- `ui` never imports `core/src/ports`, `core/src/api-contract` or `lib/src/ports-context`. A design-system component gets data through props and reports through callbacks.
- `lib/src/ports-context` is not importable from any `model` or `lib` segment, from `entities/*/ui`, or from `ui`.
- `surfaces` never imports `lib/src/ports-context` and never calls a port method. It may name a port **type** (`import type`) to type the prop it forwards from the route to a feature.
- No slice imports another slice of the same layer, with no exception and no `@x` notation. What two slices share moves down a layer; what must run together is composed one layer up, through props and slots.

**Packages outside the stack (T-71).** The boundaries map (`packages/lint-config/rules/package-boundaries/package-map.mjs`) also gives a type to the packages that sit outside the stack: `apps/api` is `api-app` (it may depend on `config` and `core`; its imports are row 34 of [§14](#14-lint-rules-arch-02-and-arch-11)); `apps/e2e` is `e2e-app` (imports no workspace package, and may declare the apps it starts as `devDependencies` so that they build first); the config packages, `scripts/afk`, `scripts/ops` and the repo root are `tooling`, which every package may import and declare and which imports no stack package. `@supertool/port-fakes` is a test-file import and a `devDependency` of the layer packages (`app-shell`, `surfaces`, `widgets`, `features`, `entities`) (T-52). A package in `apps/<tool>` that the map does not name is a tool app (`app`). A package that the map does not know counts as `unclassified-package`; there is none.

## 3. Segments and the public API

### Segments

Segment names say what the content is for, never what technical form it has. `components/`, `hooks/`, `types/`, `utils/`, `helpers/` and `constants/` do not exist at any level of a layer package.

| Segment | Holds | May import inside the slice |
| --- | --- | --- |
| `ui` | Components (server and client), the hooks they use, form wiring (react-hook-form), the slice's reactions: navigation, inline messages | `api`, `model`, `lib` |
| `api` | The slice's server edge: readers (`fetch-*`, wrapped in React `cache()`) and action factories that take ports as a parameter, call them, and translate the outcome into a serializable result | `model`, `lib` |
| `model` | Business rules and state without React: zod schemas, pure decision functions, search-param parsing, result and view-model types, scenario limits, a zustand store when one is justified ([§8](#8-state)) | `lib` |
| `lib` | Technical helpers that two or more segments of the slice share. No React, no ports | — |

Direction inside a feature or entity slice: **`ui → api → model → lib`** (T-47). `model` is the innermost domain core: it never sees React, Next.js, next-intl, a port container or the transport. `api` sits outside it, the way a controller sits outside a service.

Per layer:

| Layer | Segments | Notes |
| --- | --- | --- |
| `features` | `ui`, `api`, `model`, `lib` | Create only the segments the slice needs |
| `entities` | `ui`, `api`, `model`, `lib` | `api` holds shared **reads** only; `ui` holds entity atoms that take domain data through props |
| `widgets` | `ui`, `model`, `lib` | No `api`. `model` holds only the block's own UI-state rules |
| `surfaces` | `ui`, `lib` | No state beyond a component's local `useState`; no `api`; `lib` has no React |

External imports per segment. The Allowed column is the complete list: `segment-imports` ([§14](#14-lint-rules-arch-02-and-arch-11)) rejects everything else (T-72). A new library for a segment is added here and to the rule in the same PR. The Forbidden column names the imports that people try most often. A test file may also import `vitest`; in `ui` and `api` also `@supertool/port-fakes`; in `ui` also `@testing-library/*`.

| Segment | Allowed | Forbidden |
| --- | --- | --- |
| `ui` | `react`, `react-dom`, the Next.js modules of [§6](#6-nextjs-imports), `next-intl`, the UI libraries of T-50 where [§6](#6-nextjs-imports) lets them (`react-hook-form`, `@hookform/resolvers`, `lucide-react`, `recharts`, `next-themes`), `@supertool/ui`, `@supertool/lib`, `@supertool/core`, `@supertool/config`, lower layers | Adapters, vendor SDKs, `next/headers`, `next/cache` |
| `api` | `server-only`, `react` (`cache` only), `next/cache`, `next-intl/server`, `zod`, `@supertool/core`, `@supertool/config`, `@supertool/lib/src/{action-state,i18n-navigation}`, lower-layer `api` and `model` | React components and hooks, `next/headers`, `lib/src/ports-context`, adapters |
| `model` | `zod`, `zustand` (features only), `@supertool/core/src/{primitives,app-error,api-contract}`, types of `@supertool/core/src/ports`, `@supertool/config`, lower-layer `model` | `react`, `next/*`, `next-intl`, values of `core/src/ports`, `lib/src/ports-context` |
| `lib` | `@supertool/core/src/primitives`, `@supertool/config` | Everything else |

### Public API: `slice/segment/file`, no barrels

There are no `index.ts` re-export files anywhere. The public surface of a slice is expressed by import shape:

- A file placed **directly in a segment** is public.
- A **directory inside a segment** is private to the public file it is named after (kebab-case of the file name) or, when several public files share it, to the segment.
- Other packages import exactly `@supertool/<layer>/src/<slice>/<segment>/<file>` — three path parts after `src/`, never deeper.
- Inside a slice, relative imports are unrestricted.

```txt
packages/features/src/transactions-export/
├── ui/
│   ├── ExportMenu.tsx                 public
│   ├── ExportMenu.module.scss
│   ├── ExportMenu.test.tsx
│   └── export-menu/                   private to ExportMenu
│       ├── use-export-menu.ts
│       └── download-blob.ts
├── api/
│   ├── create-export-transactions-action.ts
│   └── create-export-transactions-action.test.ts
└── model/
    ├── export-filter-query.ts
    └── export-result.ts
```

```ts
import { ExportMenu } from '@supertool/features/src/transactions-export/ui/ExportMenu';
```

File naming keeps the repo convention: a component file and its co-located `.module.scss` / `.test.tsx` / `.stories.tsx` are PascalCase after the component; every other file and every directory is kebab-case.

For the `shared` packages the same rule applies one level up, because they have segments but no slices: `@supertool/core/src/<segment>/<file-or-topic>/<file>`, for example `@supertool/core/src/primitives/money/format-amount`. `@supertool/ui` is one segment by itself: one flat directory per component, `@supertool/ui/src/<component>/<Component>`, with a helper used by one component next to it and shared helpers in `src/lib/` (T-90).

## 4. Slices of supertool

The lists below come from the inventory, not from the ws3 draft; the differences are listed in [§12](#12-waves) and were approved as T-43.

### Entities

An entity is admitted when two or more slices use its types, rules or reads. With one consumer the code stays in that feature.

| Slice | Content | Why it is an entity |
| --- | --- | --- |
| `transaction` | Type constants (`income` / `expense`), the transactions-list URL contract (search-param names, redirect-query builder), date display helper, the shared `fetch-transactions` reader, `find-nearest-transaction-page` (the current page, or the last one when it has no rows), `list-place` (the search and the page of a list in its address) | Read by `transactions-list`, `transactions-by-category`, `analytics`, `transaction-form`, `transaction-delete`; `recurring-transactions-list` uses the type constants, the page param and the date helper; `recurring-transaction-form` uses the type constants and the page param; `recurring-transaction-manage` uses the page param; `transaction-delete` and `bulk-delete` look for the nearest page; `dishes-manage` and `recipes-list` use `list-place` |
| `recurring-transaction` | The shared `fetch-recurring-transactions` reader, `find-recurring-transaction-page` (the page of the list that holds a rule), `find-nearest-recurring-transaction-page` (the current page, or the last one when it has no rows), the search-param name of the status filter | Read by `recurring-transactions-list`; `recurring-transaction-form` and `recurring-transaction-manage` look for the page of a rule after a change; `recurring-transaction-manage` and `bulk-delete` look for the nearest page |
| `category` | Two-level hierarchy helpers, label lookup, the `fetch-category-list` reader, the two-pane `CategoryPicker` | `CategoryPicker` is used by `transaction-form`, `recurring-transaction-form` and `transactions-list`; the hierarchy by `categories-manage` and `transactions-by-category`; the label by the lists, `recurring-transactions-list` included |
| `diary-day` | The comparison of a total with the limit of its day, the link to a day | Used by `diary-manage` and `diary-week` |
| `dish` | The schema of the form of a dish, the request body built from its values, the storing of a new dish, the reader of all dishes for a choice | Used by `dishes-manage`, `diary-manage` and `recipe-form` |
| `period` | Month model (`parsePeriod`, `getMonthDateRange`, …) with its bounds (T-115), the dates and the query of a list of one month or of all months (`list-period`), period label, period search-param names, first-run auto-fit (`resolve-default-period` + `fetch-latest-transaction-date`) | Read by `period-select`, `analytics`, `transactions-list`, `transactions-by-category`, `transaction-form`, `transaction-delete`, `bulk-delete`; `recurring-transaction-form` uses the bounds of a day |
| `quantity` | The bounds of an amount of food as a typed text, in portions and in grams | Used by `diary-manage` and `recipe-form` |
| `recipe` | The calories of a recipe as text, or what is missing for them | Used by `recipe-form`, `recipe-view` and `recipes-list` |
| `session` | The current profile read (`fetch-profile`, `fetch-profile-locale`), the profile type | Read by `app-shell` (layout, guards), `onboarding`, `profile`, the landing and auth surfaces |

Entities never import each other. Where a transaction row needs a category label, the composing feature passes it in.

### Features

| Slice | Content | Segments |
| --- | --- | --- |
| `auth` | Sign-in form, sign-up form, change-password form, sign-out; the auth form schema and the auth error → message-key map | `ui`, `model` |
| `onboarding` | Currency step, categories step, step indicator; complete-onboarding, assign-default-categories, update-default-currency | `ui`, `api`, `model` |
| `analytics` | The five dashboard cards with their skeletons, recent transactions, dashboard filters, dashboard search-param parsing, five analytics readers | `ui`, `api`, `model` |
| `transactions-list` | Grouped card list, card, empty and error states, skeleton, pagination, filters (type, search, sort, category), list search-param parsing | `ui`, `model` |
| `recurring-transactions-list` | One page of the recurring transactions, the row with the interval in words and the link to its form, the empty and error texts, the status filter, search-param parsing; the slots `renderPagination`, which the surface fills with `TransactionPagination` of `transactions-list`, `renderRowActions`, filled with `recurring-transaction-manage`, and `renderSelectionArea` and `renderSelect`, filled with `bulk-delete` | `ui`, `model` |
| `recurring-transaction-form` | The create/edit form of a recurring transaction, its schema, request-body builder, create and update actions with the reason of a refusal, the single-rule reader, redirect to the page of the list that holds the rule | `ui`, `api`, `model` |
| `recurring-transaction-manage` | Pause, resume and delete of one row, the confirmation of the delete, the three actions, the page of the list that is shown after a change | `ui`, `api`, `model` |
| `transactions-by-category` | Accordion, category detail list, skeletons, the by-category reader | `ui`, `api` |
| `transaction-form` | The create/edit form, its schema, request-body builder, create and update actions, the single-transaction reader; a save leads to the page that holds the transaction, in the month of its date, or in all months when the form was opened from there; a create can also stay in the form for the next transaction, and the way out then leads to the transaction saved last | `ui`, `api`, `model` |
| `transaction-delete` | Row actions, delete confirmation, delete action, redirect after delete | `ui`, `api` |
| `bulk-delete` | Selection context, select checkbox, action bar, confirm dialog for two kinds of items, transactions and recurring transactions: one provider and one bulk-delete action per kind, and the message above the list about items that were not deleted; both actions return the page to show | `ui`, `api`, `model` |
| `transactions-import` | Dropzone, preview, error and result panels, near-duplicate alert, the import flow hook, file checks, preview and execute actions | `ui`, `api`, `model` |
| `transactions-export` | Export menu, download helper, export action, result and filter types | `ui`, `api`, `model` |
| `period-select` | Month navigator, and the switch "All months" of the list by date | `ui`, `model` |
| `categories-manage` | Category tree, form, delete dialog, create/update/delete actions, form schema | `ui`, `api`, `model` |
| `diary-manage` | One day of the food diary: the way to another day, the total and the daily limit, the form for a dish, a new dish or one-off food, the entries with their edit and delete dialogs, record/update/delete actions, search-param parsing | `ui`, `api`, `model` |
| `diary-week` | Seven days of the food diary with the total and the state of each, the way to another week, search-param parsing | `ui`, `api`, `model` |
| `dishes-manage` | One page of the dishes with the search and the paging, the row with its delete dialog, one form for a new and a stored dish in a dialog above the list, create/update/delete actions, search-param parsing | `ui`, `api`, `model` |
| `recipes-list` | One page of the recipes with their links, the search, the empty and error texts, the paging, the message after a deletion, search-param parsing | `ui`, `api`, `model` |
| `recipe-view` | One recipe for reading, the message after its save, the single-recipe reader | `ui`, `api` |
| `recipe-form` | The form of a recipe with its lists of ingredients and steps, its schema, request-body builder, the calories while the person types, one action that stores a new or a changed recipe and one that adds a product, redirect to the recipe | `ui`, `api`, `model` |
| `recipe-delete` | The button with its confirmation, the delete action, redirect to the list | `ui`, `api` |
| `profile` | Profile form (names), update-profile, update-locale | `ui`, `api`, `model` |
| `delete-account` | Danger-zone section, type-to-confirm schema, delete-account action | `ui`, `api`, `model` |

Cross-slice knots of the code before the migration and how they were dissolved (none became a cross-slice import):

| Before | Now |
| --- | --- |
| `TransactionCard` imports the bulk-delete checkbox and the row actions | `transactions-list` exposes slots (`renderSelectionArea` around the rows, `renderSelect` and `renderRowActions` in each row); the `transactions` surface fills them with `bulk-delete` and `transaction-delete` |
| `CategoryDetailList` (by-category) imports bulk-delete and the pagination of the list | The same two slots for the selection, and `renderPagination`, which the surface fills with `TransactionPagination` of `transactions-list` |
| Onboarding's categories step imports the import dropzone, panels and `useImportFlow` | `transactions-import` exposes an embeddable flow component with callbacks; the `onboarding` surface passes it to the categories step as a slot. The host reports through functions, so a small client component of the surface fills the slot |
| `TransactionForm` and `TransactionFilters` both import `CategoryPicker` | `CategoryPicker` is an entity UI atom (`entities/category/ui`) |
| Row actions, the form and the list all build the same list URL | The URL contract lives in `entities/transaction/model` |

### Widgets

A block enters the `widgets` layer only when all three hold: it needs domain data or ports (otherwise it is `@supertool/ui`, whatever its size); it coordinates two or more features **or** is layout chrome; and two or more surfaces (or `app-shell`) consume it (otherwise it stays inside its one surface).

| Slice | Content |
| --- | --- |
| `app-frame` | App shell, top bar, sidebar and mobile drawer, tool nav, user menu with theme and locale switchers, sidebar context |

That is the whole layer today. `app-frame` is layout chrome mounted by `app-shell` around every authenticated screen. The dashboard cards are features, not widgets: each is a self-contained read with one consumer.

### Surfaces

One surface per screen group; a route file points at one public `ui` entry of a surface.

| Surface | Public entries (one per route) |
| --- | --- |
| `landing` | `LandingScreen` (+ its private sections); `LandingFooter`, which the root layout passes to `AppFrame` of `app-shell` for the footer slot of `app-frame` (T-150) |
| `auth` | `SignInScreen`, `SignUpScreen` |
| `onboarding` | `OnboardingScreen` |
| `diary` | `DiaryScreen`, the start page of Health and Food |
| `week` | `WeekScreen`: a week of the food diary |
| `dishes` | `DishesScreen` |
| `recipes` | `RecipesScreen`, `RecipeNewScreen`, `RecipeScreen`, `RecipeEditScreen`, `RecipeNotFoundScreen` |
| `dashboard` | `DashboardScreen` |
| `transactions` | `TransactionsScreen`, `TransactionNewScreen`, `TransactionEditScreen`, `TransactionsByCategoryScreen`, `CategoryTransactionsScreen`, `TransactionsImportScreen` |
| `recurring-transactions` | `RecurringTransactionsScreen`, `RecurringTransactionNewScreen`, `RecurringTransactionEditScreen` |
| `categories` | `CategoriesScreen`, `CategoryNewScreen`, `CategoryEditScreen` |
| `settings` | `SettingsScreen` |
| `error` | `ErrorScreen`, which `error.tsx` of the app renders in the place of any page (T-151) |

A surface decides what is on the screen, lays it out, places `Suspense` boundaries and connects slices (the result of one starts the action of another, one slice fills another's slot). It owns no domain state, calls no port and runs no transport. Filter and period state live in URL search params, so a surface needs no `model`.

## 5. Ports and adapters

A **port** is a TypeScript interface in `@supertool/core/src/ports/`. An **adapter** is the one package that implements it over a vendor SDK or a platform global. Vendor code lives only in adapters; only `app-shell` imports adapters, and only inside a composition root. Adding a port is an architecture change: it needs a row in this section first.

### What the inventory confirmed

| Port | Adapter | Runtime | Status |
| --- | --- | --- | --- |
| `EnvConfig` | `@supertool/adapter-env` | server | Needed: 2 `process.env` readers |
| `BackendApi` | `@supertool/adapter-backend-api` | server | Needed: 27 SDK call sites |
| `AuthGateway` (client), `ServerSession` (server), session-cookie check (proxy) | `@supertool/adapter-auth` | client, server, proxy | Needed: 4 client consumers, 1 proxy use, 1 cookie purge |
| `ErrorReporter` | `@supertool/adapter-error-reporter` | all | Minimal console sink (T-46): closes the silent-failure gap in server actions and gives the `console` ban a target |
| ~~`CookieService`~~ | — | — | Not created: no general cookie use |
| ~~`KeyValueStore`~~ | — | — | Not created yet: no storage use. Its adapter will be `packages/adapters/key-value-store`, the only place where the browser storage is allowed (row 17 of §14) |
| ~~`Notifier`, `Analytics`, `FeatureFlags`~~ | — | — | Not created: no toasts, no tracking, no flags in the app |

The rules for `localStorage`, `sessionStorage` and `document.cookie` are active from day one even though no adapter exists; the first real need creates the port and the adapter together. The browser storage is never used directly: row 17 of §14 allows it in `packages/adapters/key-value-store` only, and supertool has no such adapter yet. `document.cookie` has no exception.

When the first need comes, `localStorage` and `sessionStorage` are two separate instances of the port `KeyValueStore`, never one store that mixes them. One function of the adapter, `createKeyValueStore(getStorage)`, returns an instance that handles the storage errors. The adapter calls it with `() => globalThis.localStorage` and with `() => globalThis.sessionStorage` and exports the instances, because the storage is not allowed outside the adapter. It gets a function and not the storage itself, because reading `globalThis.localStorage` can throw when the browser blocks it: so the read happens inside the error handling, and an import touches no storage. A server render must not reach the storage at all: Node has a `sessionStorage` of its own, which all requests share, so the adapter checks that it runs in a browser and does not count on an error. The story that creates the adapter covers both cases with tests.

### Interfaces (sketch)

Sketches fix the shape, not the final signatures. All money amounts in every type are strings (hard rule 1); the port types come from `api-contract` and never widen them.

```ts
// @supertool/core/src/ports/env-config.ts
export interface EnvConfig {
  apiUrl: string;
  moneyTrackerUrl: string;
  healthAndFoodUrl: string;
}
```

```ts
// @supertool/core/src/ports/error-reporter.ts
export interface ErrorReporter {
  report: (error: unknown, context?: Record<string, string>) => void;
}
```

```ts
// @supertool/core/src/ports/backend-api.ts — one member per OpenAPI tag (T-41)
export interface TransactionsApi {
  findAll: (query: TransactionListQuery) => Promise<TransactionListResponseDto>;
  findOne: (id: string) => Promise<TransactionResponseDto>;
  create: (body: CreateTransactionDto) => Promise<TransactionResponseDto>;
  update: (id: string, body: UpdateTransactionDto) => Promise<TransactionResponseDto>;
  remove: (id: string) => Promise<void>;
  bulkDelete: (body: BulkDeleteTransactionsDto) => Promise<BulkDeleteResponseDto>;
  importPreview: (file: File) => Promise<TransactionImportPreviewResponseDto>;
  importExecute: (file: File, previewToken: string) => Promise<TransactionImportResponseDto>;
  export: (query: TransactionExportQuery) => Promise<ExportedFile>; // { content: Blob, fileName, isTruncated }
}

export interface RecurringTransactionsApi {
  findAll: (query: RecurringTransactionListQuery) => Promise<RecurringTransactionListResponseDto>;
  findOne: (id: string) => Promise<RecurringTransactionResponseDto>;
  create: (body: CreateRecurringTransactionDto) => Promise<RecurringTransactionResponseDto>;
  update: (id: string, body: UpdateRecurringTransactionDto) => Promise<RecurringTransactionResponseDto>;
  pause: (id: string) => Promise<RecurringTransactionResponseDto>;
  resume: (id: string) => Promise<RecurringTransactionResponseDto>;
  remove: (id: string) => Promise<void>;
  bulkDelete: (body: BulkDeleteRecurringTransactionsDto) => Promise<BulkDeleteResponseDto>;
}

export interface CategoriesApi {
  findAll: () => Promise<CategoryResponseDto[]>;
  create: (body: CreateCategoryDto) => Promise<CategoryResponseDto>;
  createDefaults: () => Promise<DefaultCategoriesResponseDto>;
  update: (id: string, body: UpdateCategoryDto) => Promise<CategoryResponseDto>;
  remove: (id: string, body: DeleteCategoryDto) => Promise<void>;
}

export interface DishesApi {
  findAll: (query: DishListQuery) => Promise<DishListResponseDto>;
  create: (body: CreateDishDto) => Promise<DishResponseDto>;
  update: (id: string, body: UpdateDishDto) => Promise<DishResponseDto>;
  remove: (id: string) => Promise<void>;
}

export interface FoodDiaryApi {
  getToday: () => Promise<DiaryDayResponseDto>;
  getDay: (date: string) => Promise<DiaryDayResponseDto>;
  getCurrentWeek: () => Promise<DiaryWeekResponseDto>;
  getWeek: (date: string) => Promise<DiaryWeekResponseDto>;
  createEntry: (body: CreateDiaryEntryDto) => Promise<DiaryEntryResponseDto>;
  updateEntry: (id: string, body: UpdateDiaryEntryDto) => Promise<DiaryEntryResponseDto>;
  removeEntry: (id: string) => Promise<void>;
  setDailyLimit: (body: SetDailyLimitDto) => Promise<DailyLimitResponseDto>;
}

export interface AnalyticsApi {
  getMonthlySummary: (query: DateRangeQuery) => Promise<MonthlySummaryResponseDto>;
  getCategoryBreakdown: (query: DateRangeQuery) => Promise<CategoryBreakdownResponseDto>;
  getMonthlyTrend: (query: DateRangeQuery) => Promise<TrendResponseDto>;
  getTopCategories: (query: TopCategoriesQuery) => Promise<TopCategoriesResponseDto>;
  getDailySpending: (query: DateRangeQuery) => Promise<DailySpendingResponseDto>;
  getByCategory: (query: DateRangeQuery) => Promise<ByCategoryResponseDto>;
}

export interface UsersApi {
  me: () => Promise<UserResponseDto>; // signed out is an AppError with UNAUTHORIZED
  updateMe: (body: UpdateUserDto) => Promise<UserResponseDto>;
  deleteMe: () => Promise<void>;
}

export interface BackendApi {
  transactions: TransactionsApi;
  recurringTransactions: RecurringTransactionsApi;
  categories: CategoriesApi;
  dishes: DishesApi;
  recipes: RecipesApi;
  foodDiary: FoodDiaryApi;
  analytics: AnalyticsApi;
  users: UsersApi;
}
```

```ts
// @supertool/core/src/ports/auth-gateway.ts — client runtime
export type AuthResult = { ok: true } | { ok: false; code: string };

export interface AuthGateway {
  signIn: (credentials: { email: string; password: string }) => Promise<AuthResult>;
  signUp: (input: SignUpInput) => Promise<AuthResult>;
  changePassword: (input: { currentPassword: string; newPassword: string }) => Promise<AuthResult>;
  signOut: () => Promise<void>;
}

// @supertool/core/src/ports/server-session.ts — server runtime
export interface ServerSession {
  clearSessionCookies: () => Promise<void>;
}
```

```ts
// @supertool/core/src/ports/registry.ts — one typed set per runtime, so no member is ever nullable
export interface ServerPorts {
  env: EnvConfig;
  backendApi: BackendApi;
  session: ServerSession;
  errorReporter: ErrorReporter;
}

export interface ClientPorts {
  auth: AuthGateway;
  errorReporter: ErrorReporter;
}

export interface ProxyPorts {
  checkHasSessionCookie: (request: Request) => boolean;
}
```

Port rules:

- A port method either resolves with data or throws `AppError` ([§9](#9-error-model)). Vendor error objects, hey-api `{ data, error }` tuples and `Response` objects never leave an adapter.
- `AuthGateway` returns a result type because a wrong password or a taken email is an expected outcome, not a failure.
- The `Cookie` header that authenticates server-side API calls is not a port concern of slices: the server composition root reads the incoming cookies once and hands them to the backend adapter factory.

### Adapters

| Adapter | Implements | Vendor / global | Notes |
| --- | --- | --- | --- |
| `adapter-env` | `EnvConfig` | `process.env` | Factory `createEnvConfig()`: zod-parsed on every call, never at module load, so `next build` needs no value and a missing `API_URL` fails at the entry that asks for it. Only the addresses of the tools have a default, the local ones (T-165). New variables also go to turbo `globalEnv` and the CI placeholders |
| `adapter-backend-api` | `BackendApi` | `@hey-api/*`, generated `sdk.gen.ts` + fetch client | Factory `createBackendApi({ apiUrl, cookieHeader, errorReporter })`. Owns `openapi-ts.config.ts`; the `client-drift` CI job keeps working. Converts every non-2xx and network failure to `AppError` |
| `adapter-auth` | `AuthGateway`, `ServerSession`, `ProxyPorts['checkHasSessionCookie']` | `better-auth/react`, `better-auth/client/plugins`, `better-auth/cookies` | The only place that knows the `better-auth` cookie prefix. `ServerSession` receives the cookie store from the composition root; the adapter does not import `next/headers`. One file per runtime |
| `adapter-error-reporter` | `ErrorReporter` | `console` | Factory `createConsoleErrorReporter()`. No external telemetry (project rule); a second sink would be a new adapter |

Every adapter depends on `@supertool/core` and nothing else internal, declares its vendor packages in its own `package.json`, and appears in the `dependencies` of `@supertool/app-shell` only. T-22 applies: a PR that touches `adapter-auth` needs a human. The generated files do not; the CI job `client-drift` checks them (T-140).

**T-16 mechanics.** `types.gen.ts` is generated into `@supertool/core/src/api-contract/`; `sdk.gen.ts`, `client.gen.ts` and the `client/` and `core/` runtime folders are generated into `adapter-backend-api`. hey-api writes one output directory per job, so one config of `adapter-backend-api` has two jobs (T-112). `pnpm generate:client` runs them; a regenerated tree equals the committed tree, and `client-drift` checks both directories.

### Composition roots

All of them live in `@supertool/app-shell/src/composition/`.

| Root | Runtime | How it is obtained |
| --- | --- | --- |
| `getServerPorts()` | RSC render | `cache(createServerPorts)`: one container per request, memoized for the render |
| `createServerPorts()` | Server actions, route handlers | Called explicitly at the entry of the handler; React `cache()` does not memoize outside a render |
| `createErrorReporter()` | Any | Builds the reporter alone, for code that runs while `next build` renders pages (the next-intl request config): `createServerPorts()` reads the environment and would fail there without `API_URL`. `createServerPorts()` uses it too |
| `PortsProvider` + `usePorts()` | Browser | Client adapters are constructed once, when the module of the provider loads; the server passes only serializable data into it. The context **declaration** lives in `@supertool/lib/src/ports-context`, its **value** is built here |
| `createProxyPorts()` | Proxy (`proxy.ts`) | Built once per app instance; holds only stateless members. A member that depends on the request is built per request |

`createServerPorts()` is the only code that imports `next/headers`: it reads the cookie store, builds the cookie header for the backend adapter and passes the store to `ServerSession`.

### Who may touch ports

| Place | Access |
| --- | --- |
| `@supertool/ui` | None. Props and callbacks only |
| `model`, `lib` of any slice | Explicit parameters only. Importing `ports-context` is a lint error |
| `features/*/api`, `entities/*/api` | Explicit parameters: a reader is `(api, params) => …`, an action factory is `(ports) => (input) => …` |
| `features/*/ui`, `widgets/*/ui` client leaf | `usePorts()` in the smallest client component that needs it (today: only the `auth` slice; in `app-shell`, the sign-out of the user menu and the report of a render error) |
| `surfaces` | Pass-through only. A surface receives server ports from the route as a prop and forwards them to the feature entries that read data; it never calls one |
| `app-shell` | Builds every container |

`usePorts()` is a service locator, tolerated at the edge of the React tree and nowhere else. Everything that holds a rule receives its dependencies in its signature, which is what makes `model` and `api` testable without React, Next.js or a network.

## 6. Next.js imports

The target allow-list, per module:

| Module | Allowed in |
| --- | --- |
| `next/headers` | `app-shell/src/composition` only |
| `next/server` | `app-shell/src/proxy`, the app's `proxy.ts` entry |
| `next/cache` (`revalidatePath`) | `features/*/api` |
| `next/navigation` | `ui` segments of `features`, `widgets`, `surfaces`; `app-shell`; route files |
| `next/dynamic`, `next/link`, `next/image` | `ui` segments of `features`, `widgets`, `surfaces`, `entities` |
| `next/font/*` | `app-shell` (document shell) |
| `next` (types such as `Metadata`, `NextConfig`) | route files, `next.config.ts`, `app-shell`, `surfaces/*/ui` (metadata builders) |
| `next-intl`, `next-intl/server` | `ui` segments of `entities`, `features`, `widgets`, `surfaces`; `features/*/api` (`getLocale`); `app-shell`; route files |
| `next-intl/navigation`, `next-intl/routing` | `@supertool/lib/src/i18n-navigation` only (T-45) |
| `next-intl/middleware`, `next-intl/plugin` | `app-shell/src/proxy`, `next.config.ts` |
| `next-themes` | `app-shell` (provider), `widgets/*/ui` (switchers) (T-50) |

Never, in any form: `@supertool/core`, `@supertool/config`, `@supertool/ui`, any `model` segment, any `lib` segment, any adapter. `@supertool/lib` may import Next.js and next-intl only inside `i18n-navigation/`, the locale-aware `Link` / `redirect` / `useRouter` wrapper that 41 source files use today. It also holds `LatestQueryProvider`, the one owner of the query that the controls of a screen write.

**`process.env` (T-48).** It is read in `adapter-env` and in root-level `*.config.ts` files only; `next.config.ts` keeps a local parse of the one variable it needs, because build-time config is not application code. A `createToolNextConfig()` factory in `app-shell` was recorded for when a second tool app exists. It exists, and the factory is still not worth it: the two files share about 20 lines, and `next.config.ts` loads before the packages are transpiled. The next tool is the moment to look again.

**UI libraries (T-50).** They get allow-lists, not wrappers: `@base-ui/*` and `sonner` only in `@supertool/ui`; `recharts` only in `features/*/ui`; `next-themes` only in `app-shell` and `widgets/*/ui`; `react-hook-form` only in `ui` segments; `lucide-react` in any `ui` segment and `@supertool/ui`; the tool config names an icon by a key of `widgets/app-frame/ui/nav-icon`. Wrapping `recharts` as chart primitives of `@supertool/ui` is recorded as a later idea; it would be a redesign, not a migration step.

`import 'server-only'` goes at the top of every `api` reader, every action factory and the server composition root; `next build` then fails if one of them is pulled into a client bundle.

## 7. Server reads and server actions

The app is server-first: every read happens in a server component, every mutation is a server action, and the browser never calls the API client. That makes "how does a server function inside a slice get its ports?" the central design question, because `getServerPorts()` lives in `app-shell` and a slice may not import upward.

The rule (T-40) keeps the dependency direction intact: **logic lives in the slice's `api` segment and takes ports as a parameter; the entry that the framework calls lives in `app-shell` and supplies them.** A `'use server'` directive exists only in `app-shell/src/server-actions/`.

**Reads.** What a page must read, parse or redirect on before it renders is a **page loader** in `app-shell/src/page-loaders/`, one per route that needs it (T-152): the server ports, the guard, the search params, the reads, the redirects, and then the plain data of the screen. The route file awaits the params, sets the locale, calls the loader, passes the bound server actions and renders the screen. `app-shell` never imports `surfaces`, so a loader has a return type of its own. A port that a screen forwards is part of the data; the surface hands it to the feature's server component, and the component calls its own reader.

```tsx
// apps/money-tracker/src/app/[locale]/dashboard/page.tsx
const DashboardPage: FC<Props> = async (props) => {
  const [{ locale }, searchParams] = await Promise.all([props.params, props.searchParams]);

  setRequestLocale(locale);

  const { analyticsApi, transactionsApi, dateFrom, dateTo, type } = await loadDashboardPage({
    locale,
    searchParams,
  });

  return (
    <DashboardScreen
      analyticsApi={analyticsApi}
      transactionsApi={transactionsApi}
      dateFrom={dateFrom}
      dateTo={dateTo}
      type={type}
      locale={locale}
    />
  );
};
```

```ts
// packages/app-shell/src/page-loaders/load-dashboard-page.ts
import 'server-only';

export const loadDashboardPage = async ({
  locale,
  searchParams,
}: LoadDashboardPageParams): Promise<DashboardPageData> => {
  const { backendApi } = await getServerPorts();
  await requireOnboardedProfile({ backendApi, locale });

  const { dateFrom, dateTo, type } = await resolveDashboardSearchParams(
    backendApi.transactions,
    searchParams,
    locale,
  );

  return {
    analyticsApi: backendApi.analytics,
    transactionsApi: backendApi.transactions,
    dateFrom,
    dateTo,
    type,
  };
};
```

```ts
// packages/features/src/analytics/api/fetch-monthly-summary.ts
import 'server-only';

export const fetchMonthlySummary = cache(
  async (analyticsApi: AnalyticsApi, range: DateRange): Promise<MonthlySummaryResult> => { … },
);
```

**Mutations.** The slice exports an action factory; a `'use server'` module in `app-shell` binds it to the request's ports; the route passes the bound action down as a prop until it reaches the client leaf that submits.

```ts
// packages/features/src/transaction-form/api/create-create-transaction-action.ts
import 'server-only';

export const createCreateTransactionAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ values, view, locale, afterSave }: CreateTransactionInput): Promise<TransactionFormState> => { … };
```

```ts
// packages/app-shell/src/server-actions/transaction-form.ts
'use server';

export const createTransaction = async (input: CreateTransactionInput): Promise<TransactionFormState> =>
  createCreateTransactionAction(await createServerPorts())(input);
```

**Verdict (ARCH-07).** The prop threading is light enough, so the rule stays: in both reference slices the route hands the action to the component in one step. A list between them gets a slot, not the action. The count is in the ARCH-07 card.

**Recorded fallback, not used.** If the prop threading had proved too heavy in the ARCH-07 reference slices, the fallback was a server-ports package that `api` segments may import (one `'use server'` file per action inside the slice). Switching to it needs a new decision in `decisions.md` first. Considered and rejected: a global registration slot filled at server start (hidden state that fails at runtime, not at lint time).

Conventions for every server function:

- A mutation returns `ActionState` (`idle | success | error` with a code), never throws across the server/client boundary for an expected outcome, and calls `revalidatePath` itself before returning.
- A read returns a discriminated result (`{ status: 'success', … } | { status: 'error' }`) when the screen renders an inline error state, or throws `AppError` into the nearest `error.tsx` when it does not. A failed read is never returned as an empty list or as "not found": `toReadFailure(error, locale)` in `lib/src/i18n-navigation` (T-114) redirects an `UNAUTHORIZED` read to sign-in and answers `{ status: 'error' }` for every other `AppError`.
- An `UNAUTHORIZED` mutation does not redirect (T-113): the surface shows a message with a link to sign-in and keeps the typed values. The proxy lets a server action without a session cookie through, so that the API gives this answer. `ActionErrorMessage` in `entities/src/session/ui` (T-117) renders it for every surface.
- Input is validated in the action with the same zod schema from `model` that the form uses.
- Route guards (`requireOnboardedProfile`: fetch the profile, redirect to sign-in or onboarding) live in `app-shell/src/guards` and are called by the page loaders, or by a route file that needs no loader.

## 8. State

Binding decision T-15, restated as placement rules:

| State | Lives in |
| --- | --- |
| Server data | Nowhere on the client. It arrives as props from a server component and is refreshed by `revalidatePath` / `router.refresh()`. Copying it into a client store is a defect |
| Filters, period, page, sort, search | URL search params. Names and parsing live in `model` (slice-specific) or `entities/*/model` (shared) |
| Form state | react-hook-form in the `ui` segment, validated by a zod schema from `model` |
| Ephemeral UI state (open/closed, pending, selected rows on one screen) | `useState` / `useReducer` / `useTransition` in the `ui` segment; shared inside one slice through a strict context ([§10](#10-contexts)) |
| Client state shared across distant components, where props and one context are not enough | A **zustand** store in `features/<slice>/model/`, and only there |

- **No Effector, anywhere.** A lint rule bans every `effector*` import repo-wide.
- **zustand needs a reason.** No store exists today and none is planned. A slice may add one only when all hold: the state is client-only (no server truth), it outlives a single component subtree or is written from outside React, and a context would force unrelated subtrees to re-render. The plan that adds the store states which condition holds. The store never leaves its slice: other slices get data through the slice's `ui` entries.
- **Any other state library** needs a new decision in `decisions.md`.
- `surfaces` and `widgets` never hold a store; `entities` never hold one either (an entity has no process).

What else `model` contains: zod schemas, pure decision and mapping functions (`buildTransactionRequestBody`, `checkHasActiveFilters`, `parseTransactionsSearchParams`), result and view-model types, scenario constants and limits. `model` code is a function with its dependencies in its parameters.

## 9. Error model

One failure convention: **`AppError`**, defined in `@supertool/core/src/app-error/`.

```ts
// sketch (T-54)
export const UNKNOWN_ERROR_CODE = 'UNKNOWN';

export type AppErrorCode = ErrorCode | typeof UNKNOWN_ERROR_CODE;

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly statusCode: number | undefined;
  readonly details: unknown;

  constructor(params: { code: AppErrorCode; message: string; statusCode?: number; details?: unknown; cause?: unknown });
}

export const convertToAppError = (error: unknown): AppError => …;
```

`ErrorCode` is the API's code list (`NOT_FOUND`, `VALIDATION_ERROR`, `CONFLICT`, …); it moves from `packages/shared` into `core/src/app-error` because `core` imports nothing, and `apps/api` keeps importing the same constant.

- **Ports throw `AppError` and only `AppError`.** The backend adapter maps the API error body `{ statusCode, code, message, details? }` onto it one to one; a network failure or an unparseable body becomes `UNKNOWN`. The adapter reports unexpected failures to `ErrorReporter` once, before throwing.
- **Expected outcomes are not errors.** "Email already registered", "category has children", "file over the limit" are branches of a scenario. They are modelled as a result type in the slice's `model` and returned.
- **The server/client boundary carries data, not exceptions.** An action factory wraps its port calls: an `AppError` becomes `{ status: 'error', code, message? }` (no `message` for `UNKNOWN`: it can hold an internal detail) (`ActionState`, from `@supertool/lib/src/action-state`); the `ui` segment maps the code to a message key. Anything that is not an `AppError` is a bug: it is reported and rethrown to the nearest error boundary: `app/[locale]/error.tsx`, which keeps the frame, offers a retry and reports what it caught (T-151). A framework control-flow throw (`redirect`, `notFound`) is always rethrown untouched.
- **A call without an answer.** When the connection is lost, the call of an action rejects in the browser. A client component that calls an action takes `requestAction(action)` of `@supertool/lib/src/i18n-navigation/request-action`: it lets a framework throw such as `redirect` through and turns every other rejection into `{ status: 'error', code: 'UNKNOWN' }`, so the screen stays, with the typed values and the general message. The browser cannot tell a defect of the server from a lost connection, so a bug that an action rethrows gets the same message there and does not reach the error boundary; the log of the server has it. The exception is `delete-account`: it shows a message of its own for this case, so it has its own catch, which calls `unstable_rethrow(error)` of `next/navigation` first.
- **One helper** does the translation on the server (`toActionState(error)`), so no slice writes its own `catch` ladder.
- pdfaid's `recovery` field is left out: it exists to choose between two document engines, and supertool has one backend.

## 10. Contexts

There is one way to create a React context: `createStrictContext` from `@supertool/lib/src/strict-context/`. A direct `createContext` call anywhere else is a lint error.

```ts
// sketch
export const createStrictContext = <TValue>(name: string): readonly [Context<TValue | null>, () => TValue] => …;
```

The factory returns the context and its hook; the hook throws a named error when no provider is mounted. A default value cannot be declared, so a missing provider fails at the boundary instead of deep inside a flow.

Where a context is declared depends on who reads it:

| Readers | Declaration | Value built in |
| --- | --- | --- |
| Design-system components | `@supertool/ui`, next to the component | The component itself |
| Two or more slices, one value for the whole app | `@supertool/lib` (today: `PortsContext` in `ports-context`) | `app-shell/src/providers` |
| Two or more slices of one screen | `@supertool/lib` (today: `LatestQueryContext` in `i18n-navigation`) | A provider component next to the declaration (`LatestQueryProvider`); each screen in `surfaces` that uses those slices mounts it around its content |
| Exactly one slice | A private directory of that slice's `ui` segment; never exported (T-53) | The slice's own provider component |

Shape follows the value: dependencies that never change (ports) share one container; state that changes gets one narrow context per concept, with state and actions split when consumers differ.

The contexts that exist today:

- `@supertool/lib`, read by several slices: `PortsContext`, and `LatestQueryContext` (#505), the pending address that the month navigator, the switch "All months", the filters and the pagination share.
- Private to one slice: `BulkDeleteContext` (ARCH-08) and `BulkDeleteNoticeContext` (#377, #412) of `features/bulk-delete/ui`, `DishFormContext` (#464) of `features/dishes-manage/ui`, `SidebarContext` (ARCH-09) of `widgets/app-frame/ui`.
- Private to one component of `@supertool/ui`: one each in `AlertDialog` and `DropdownMenu`.

The provider tree (`NextIntlClientProvider`, the theme provider, `PortsProvider`) lives in `app-shell/src/providers` (`AppProviders`). `AppDocument` of `app-shell/src/document` mounts it inside `<body>`, and the app's root layout renders `AppDocument`.

## 11. i18n and testing

### Message namespaces (T-49)

- Message files stay in the tool app: `apps/<tool>/messages/{en,uk}/<namespace>.json`. The en/uk key-parity gate and hard rule 4 are unchanged.
- **One namespace per owner.** Each feature, widget and surface reads its own namespace and nothing else; the file is named after the owner (`transactions-list.json`, `app-frame.json`). A surface adds the suffix `Surface`, because it can share its name with a feature: `authSurface` in `auth-surface.json` next to `auth.json` (T-147). Entities with UI get one too (`category.json`, `session.json`). Truly generic strings (generic validation messages, "Cancel") live in one `common` namespace.
- No per-page namespace is left (ARCH-09): a slice migration moves its keys into its own namespace in the same PR, in both locales.
- The namespace registry (`I18N_NAMESPACE`) stays in `@supertool/config/src/i18n/`; the namespace → file map and the dynamic import of messages stay in the app, because only the app knows its `messages/` folder; the app passes the loader to `createRequestConfig` of `app-shell/src/i18n`.
- `model` and `lib` never import next-intl. They return keys or codes; `ui` translates. ICU interpolation only, no string concatenation.
- next-intl mechanics (request config, message fallback, translate-error handler, locale routing in the proxy) live in `app-shell/src/i18n` and `app-shell/src/proxy`; the app keeps the one-line entries the framework requires.

### Testing per segment

Tests are co-located (`*.test.ts(x)`) and ship in the same change as the code (hard rule 5).

| Unit | Test kind | Doubles |
| --- | --- | --- |
| `core/primitives`, `model`, `lib` | Pure unit tests | None. Dependencies are parameters |
| `api` readers and action factories | Unit tests: call with fakes from `@supertool/port-fakes`, assert the result type, the `ActionState` mapping for each `AppError` code, and the revalidated paths | Port fakes; `next/cache` is the one module mock allowed |
| `ui` | Component tests with Testing Library (jsdom), real messages for the slice's namespace | Actions and data arrive as props, so no module mocks of the slice's own code; `PortsProvider` with fakes where a leaf calls `usePorts()` |
| `entities/*/ui`, `@supertool/ui` | Component tests; stories in Storybook, each run as a test with an axe check in both themes (T-87) | None |
| `widgets`, `surfaces` | A render/compose test per public entry: the right slices in the right slots | Slices rendered for real with fakes at the edges |
| Adapters | Contract tests against the port: success mapping and every error path, with the vendor faked at its own boundary (a stub `fetch`, a stub better-auth client) | Vendor stub |
| `app-shell` | Unit tests for the proxy decision table, guards and composition roots | Port fakes |
| Whole flows | Playwright e2e + visual baselines (ARCH-03), both themes | Seeded database |

Money stays a string in every fixture; a test that builds an amount with a number literal is a defect.

**Scenarios and tests.** Every scenario of a behaviour spec ([§15](#15-capabilities-and-behaviour-specs)) has a test: a pure rule at the `model` level, a server outcome at the `api` level, an interaction at the `ui` level, a whole flow in e2e. The spec says what the system does; the table above says where the proof lives.

## 12. Waves

All waves are done; the list stays as the record of the order. The cards ARCH-02..ARCH-11 keep their IDs and were updated to match this section in the ARCH-01 PR.

| Wave | Card | Units (one agent / one PR each unless noted) |
| --- | --- | --- |
| 0 | ARCH-02 | `02a` plugin infra + fixture harness + pre-push + CI job → then in parallel `02b` package boundaries, `02c` slice and segment rules, `02d` vendor isolation, `02e` prose conventions |
| — | ARCH-03 | e2e safety net (independent, early) |
| 1 | ARCH-04 | `exports` spike for the dual packages (T-44) · `04a` `git mv packages/ui → packages/shared/ui` · `04b` `@supertool/core` (primitives, app-error with `ErrorCode`, utility types) · `04c` `@supertool/config` (routes, locales, namespaces, tools registry, API limits) and switch `apps/api` imports · `04d` `@supertool/lib` (strict-context, action-state, i18n-navigation, debounce). Sequential: each rewrites many imports |
| 2 | ARCH-05 | `05a` env port + adapter + `app-shell` skeleton with `createServerPorts` / `getServerPorts` (first) → in parallel `05b` error-reporter, `05c` backend-api (generator split with `api-contract`, 27 call sites switched, dead browser client deleted), `05d` auth (client gateway, `PortsProvider`, proxy cookie check, session purge) → `05e` port-fakes |
| 3 | ARCH-06 | `06a` package skeleton → in parallel `06b` period, `06c` category (with `CategoryPicker`), `06d` transaction, `06e` session |
| 4a | ARCH-07 | Feature package skeleton + reference slice `transactions-export`, then `transaction-delete` as the second example (T-51) + the `feature-slice` skill and a migration skill (removed by ARCH-10). Both reference slices write their baseline spec |
| 4b | ARCH-08 | 12 remaining slices, parallel within each group; each PR writes the baseline spec of the behaviour it migrates. **Group 1 (leaves):** `period-select`, `bulk-delete`, `transaction-form`, `transactions-import`, `categories-manage`, `analytics`, `profile`, `delete-account`, `auth`. **Group 2 (needs group 1 slots):** `transactions-list`, `transactions-by-category`, `onboarding` |
| 5 | ARCH-09 | `09a` widgets package + `app-frame` · `09b` surfaces, one unit per surface (7), parallel · `09c` app-shell: providers, proxy factory, i18n mechanics, guards · `09d` thin app |
| 6 | ARCH-10 | Close the contour: empty limits, page loaders in `app-shell` (T-152), the tool app typed `app`, text about the migration out of agent docs |
| any | ARCH-11 | API layering rules, any time after `02a` |

### Differences from the first ws3 draft, as resolved

ws3 itself now matches this document; the table is kept so nobody re-opens these.

| First ws3 draft | Inventory says | Resolved as |
| --- | --- | --- |
| Adapters `cookies` and `key-value-store` "if used" | No storage use; cookies only as header forwarding | Drop both; `next/headers` moves into the server composition root |
| Features `transaction-entry` and `transaction-edit` (edit + delete) | One `TransactionForm` + one hook + one schema serve both routes; delete is a separate row action | `transaction-form` (create + update) and `transaction-delete` |
| Feature `category-picker` | Imported by two features (form, filters); takes categories through props | Entity UI: `entities/category/ui/CategoryPicker` |
| Five `analytics-*` features | Five cards of 3–4 files each that share the period params, the amount formatter and one filter bar | One `analytics` slice with one public entry per card (T-43) |
| Features `auth` and `change-password` separately | The change-password form shares the auth schema, the error-key map and the auth client with sign-in/up | One `auth` slice with three form entries and sign-out |
| `bulk-delete` composed "in the surface" | Confirmed, and the same applies to `transaction-delete` inside the card and to the import flow inside onboarding | Slots; listed in [§4](#4-slices-of-supertool) |
| Surfaces: 10, one per route | Routes group naturally into 7 screen groups | 7 surfaces with one public entry per route |
| Widgets: "sidebar, user menu, month navigator, dashboard cards?" | Only the shell chrome passes the three criteria; the month navigator has one consuming surface | One widget slice `app-frame`; `period-select` is a feature |
| `period-select` includes "first-run auto-fit" | Auto-fit is `resolve-default-period` + a backend read, used by the transaction screens | `entities/period` (model + api); `period-select` is only the navigator UI |
| `lib` holds strict-context, ports-context, `ActionState` | 41 files use the next-intl navigation wrapper, which no lower package could host | `lib` also holds `i18n-navigation` (T-45) |
| `core/api-contract` for generated types; `config` for pagination bounds | `apps/api` imports 13 constants modules + 2 helpers from the same package | `core` and `config` are built packages shared with the API (T-44); `ErrorCode` goes to `core/app-error` |
| "Server actions live in the slice's `api/` segment" | `getServerPorts()` is unreachable from a slice | Action factories in `api`, `'use server'` bindings in `app-shell` (T-40) |
| Segment direction `ui → model → api → lib` | Actions validate with schemas from `model`; nothing in `model` calls `api` | `ui → api → model → lib` (T-47) |
| `next-shared` holds `createServerApiClient` and a browser client | The browser client is dead code | Delete it; no client-side backend port |

## 13. Deviations

### From canonical FSD

Each is deliberate. To move one back, change this list first.

- **A layer is a package.** Canon says a layer is a directory under `src/`; we make each layer a workspace package (and `shared` four packages), because pnpm's strict resolution plus one boundaries map then enforce layer edges mechanically, and future tool apps consume the layers as dependencies.
- **No `index.ts` public API.** Canon says a slice exposes itself through an `index.ts`; we forbid re-export files and express the public API by import shape (`slice/segment/file`), because a barrel hides cycles and drags every re-exported module into the importer, and a path rule is machine-checkable.
- **No `pages` layer; `surfaces` instead.** Canon says `pages` composes screens and owns their data loading; we keep routes in the app and compose screens in `surfaces`, because Next.js binds a route to a file inside each app while a screen should be reusable and testable outside the router.
- **`surfaces` have two segments and no state.** Canon says a page may hold any segment; we allow `ui` and `lib` only, because a screen that owns state or a backend call becomes a second home for a scenario.
- **`app-shell` never composes a screen.** Canon says `app` may import `pages`; we let only the route file render a surface, because a composition root that renders screens becomes a second composer.
- **`shared` is four packages with one-way edges.** Canon says `shared` segments import each other freely; we fix `core ← config ← lib` and narrow `ui`, because adapters may see only `core`, and `core` must stay dependency-free to be importable by the API and the adapters.
- **Adapters sit outside the layers.** Canon says a vendor client lands in `shared/api` or a slice's `api`; we put it behind a port in `core` and in an `adapter-*` package that only `app-shell` imports, because vendor code stays replaceable and a test substitutes a port instead of mocking a vendor.
- **Cross-slice imports have no exception.** Canon says a cross-import is a last resort through the public API, with `@x` between entities; we forbid it absolutely, because composing one layer up or moving shared code one layer down covers every case found in the inventory, and slices migrate in separate PRs.
- **Exactly four segments in a feature, in a fixed order.** Canon says `ui`, `api`, `model`, `lib`, `config` plus custom segments, with no fixed direction; we allow the first four in the order `ui → api → model → lib`, because one order makes `segment-direction` checkable, and what canon puts in `config` is either a business rule (`model`) or a shared value (`@supertool/config`).
- **`api` holds the server edge, not only requests.** Canon says `api` holds backend requests and their types; we put readers and server-action factories there, because in a server-first Next.js app the server function is the slice's only contact with the backend.
- **Entities carry no store and no process.** Canon says an entity may hold its own model with state; we allow types, pure rules, shared reads and UI atoms, because server truth arrives as props and a client copy would be a second source of truth.
- **No Steiger.** Canon says structure is checked by Steiger; we check it with our own oxlint plugins (T-07), because Steiger assumes directory layers and `index.ts`.

### From pdfaid (T-19: example, not template)

- No `CookieService`, `KeyValueStore`, `Notifier`, `Analytics`, `FeatureFlags` ports and no document-engine ports: the inventory found no use.
- No Effector (T-15); pdfaid's `model` rules about units and `sample` have no counterpart.
- `AppError` has no `recovery` field.
- Segment direction is `ui → api → model → lib` instead of `ui → model → api → lib` (T-47).
- A feature needs no gateway interface, gateway fake and gateway hook per slice: the per-domain `BackendApi` port is already typed in domain terms, and `@supertool/port-fakes` fakes it once (T-41). Considered and rejected: a generic `BackendChannel` (slices would spell URL paths by hand) and one port per consuming slice (about 14 ports for 23 operations).
- One tool config instead of tenant configs; no A/B-test lifecycle.
- A context read by one slice is declared in that slice's `ui`, not `model`, because `model` has no React (T-53).

## 14. Lint rules (ARCH-02 and ARCH-11)

One row per invariant. Per T-08 a rule is accepted when its `bad` fixtures fail and its `good` fixtures pass under `scripts/check-fixtures.mjs`. Fixtures live in `packages/lint-config/fixtures/<rule-id>/{bad,good}/<name>`; names below are file or directory names without extension. Rules for paths that do not exist yet are active from day one; a rule that hits existing code starts with a measured limit per package and rule in `packages/lint-config/architecture-limits.json`, which may only go down (T-62). The file is empty since ARCH-10. Row 28 has more fixtures than listed: one per form of disable comment that oxlint honours.

### Frontend (ARCH-02)

Rows 16–25 apply to the frontend scope: every tool app under `apps/` and every package under `packages/`, except `apps/api` (rows 30–34c), the tooling apps `apps/e2e` and `apps/storybook`, the config packages `lint-config`, `stylelint-config` and `typescript-config`, `scripts/` and the files at the repo root. They classify a file by its path as laid out in [§1](#1-layers-and-package-map); `@supertool/ui` is `packages/shared/ui`.

| # | Rule ID | Forbids | `bad` fixtures | `good` fixtures |
| --- | --- | --- | --- | --- |
| 1 | `package-boundaries/layer-direction` | An import (static, `export … from`, dynamic, `require`, or a relative path into another package) between packages that the map of [§2](#2-allowed-edges) does not list, at package level; an import of a package that has no type; `@supertool/port-fakes` outside a test file of a layer package. Edges to and from adapters belong to row 4, sub-path qualifiers to row 5, the imports of `apps/api` to row 34 | `feature-imports-surface`, `entity-imports-feature`, `ui-imports-entities`, `core-imports-lib`, `app-imports-feature`, `app-imports-entity`, `app-imports-lib`, `app-imports-core`, `app-test-imports-port-fakes`, `money-tracker-imports-feature`, `app-shell-imports-surface`, `relative-import-across-packages`, `feature-reexports-surface`, `feature-dynamic-imports-surface`, `feature-requires-surface`, `feature-imports-unclassified-package`, `port-fakes-outside-test`, `storybook-imports-app-shell` | `surface-imports-feature`, `feature-imports-entity`, `app-imports-page-loader`, `app-imports-surface-and-config`, `port-fakes-in-test`, `relative-import-inside-package`, `package-imports-tooling` |
| 2 | `package-boundaries/unclassified-package` (script over the workspace, not a rule) | A workspace package (or the root) that has no type in the map: neither a name in `rules/package-boundaries/package-map.mjs`, nor `@supertool/adapter-*`, nor a package directly in `apps/<tool>` | `unknown-package`, `package-without-name` | `classified-package` |
| 3 | `package-boundaries/declared-dependencies` (script over the workspace, not a rule) | A `package.json` that declares an internal dependency the map does not allow, in any dependency section; an adapter declared outside `app-shell`; `@supertool/port-fakes` outside `devDependencies`; any `dependencies` / `peerDependencies` / `optionalDependencies` entry of `core` | `feature-declares-adapter`, `core-declares-react`, `entity-declares-feature`, `port-fakes-as-dependency`, `app-declares-unclassified-package`, `app-declares-feature`, `app-declares-port-fakes`, `adapter-declared-as-dev-dependency` | `app-declares-its-three-layers`, `app-shell-declares-adapter`, `core-with-dev-dependencies-only`, `e2e-declares-the-apps-it-drives` |
| 4 | `package-boundaries/adapter-isolation` | An adapter importing anything internal except `@supertool/core` and the tooling packages (T-71); any package except `app-shell` importing `@supertool/adapter-*`; `app-shell` importing an adapter outside `src/composition/` ([§5](#5-ports-and-adapters)) | `adapter-imports-lib`, `adapter-imports-adapter`, `feature-imports-adapter`, `app-shell-provider-imports-adapter`, `app-imports-adapter` | `adapter-imports-core`, `app-shell-composition-imports-adapter` |
| 5 | `package-boundaries/shared-subpaths` | Every sub-path narrowing of [§2](#2-allowed-edges): `ui` importing anything of `core` but `src/primitives` or of `lib` but `src/strict-context` (so also `core/src/ports`, `core/src/api-contract`, `lib/src/ports-context`); `surfaces` importing `ports-context`; `ports-context` imported from a `model` or `lib` segment or from `entities/*/ui`; Storybook importing anything of `entities`, `features`, `widgets` but `src/<slice>/ui/<file>` (T-55) | `ui-imports-ports`, `ui-imports-api-contract`, `ui-imports-ports-context`, `model-imports-ports-context`, `lib-segment-imports-ports-context`, `entity-ui-imports-ports-context`, `surface-imports-ports-context`, `storybook-imports-feature-model` | `ui-imports-primitives`, `ui-imports-strict-context`, `feature-ui-imports-ports-context`, `surface-type-imports-port`, `storybook-imports-feature-ui` |
| 6 | `slice-boundaries/no-cross-slice-import` | A slice importing another slice of the same layer (features, entities, widgets, surfaces) | `feature-imports-feature`, `entity-imports-entity`, `widget-imports-widget`, `surface-imports-surface`, `relative-escape-to-sibling-slice` | `feature-imports-own-segment`, `surface-imports-two-features` |
| 7 | `slice-boundaries/slice-public-api` | An import of another package's slice that is not exactly `src/<slice>/<segment>/<file>` (the package root included) | `deep-import-private-dir`, `import-slice-root`, `import-segment-root`, `import-package-root` | `import-segment-file` |
| 8 | `slice-boundaries/private-access` | Inside a slice: importing a private directory of a public file from anywhere except that file (and its co-located test or story) or its own directory; importing a directory without an owner file from another segment | `sibling-reaches-private-dir`, `other-segment-reaches-segment-dir` | `owner-imports-private-dir`, `private-dir-internal-import`, `segment-shared-private-dir` |
| 9 | `slice-boundaries/slice-segments` | A directory directly under a slice that is not an allowed segment for its layer; the banned names `components`, `hooks`, `types`, `utils`, `helpers`, `constants` at any depth of `features`, `entities`, `widgets`, `surfaces`, `app-shell` and the `shared/*` packages (T-72); a file directly under a slice; a file directly under `src/` of a sliced layer (`*.d.ts` excepted). Only files oxlint lints (JS and TS) are seen | `feature-with-hooks-dir`, `feature-with-config-segment`, `surface-with-model`, `surface-with-api`, `widget-with-api`, `nested-utils-dir`, `file-in-slice-root`, `file-in-src-root`, `app-shell-with-components-dir`, `shared-ui-with-components-dir` | `feature-four-segments`, `surface-ui-lib`, `widget-ui-model-lib`, `shared-ui-purpose-dirs` |
| 10 | `slice-boundaries/segment-direction` | An import against `ui → api → model → lib` inside a slice, by relative path or through the own package name | `model-imports-ui`, `model-imports-api`, `lib-imports-model`, `api-imports-ui`, `model-imports-ui-through-package` | `ui-imports-api`, `api-imports-model`, `model-imports-lib` |
| 11 | `slice-boundaries/segment-imports` | An import that the Allowed column of the external-imports table of [§3](#3-segments-and-the-public-api) does not list. With a message of their own: React, Next.js or next-intl in `model` or `lib`; anything but `core/src/primitives` and `config` in `lib` (a test there may also import `vitest`); `core/src/ports` values, `lib/src/ports-context`, `@supertool/ui` and a lower-layer segment other than `model` in `model`; React other than `cache`, the `next-intl` hooks, `next/headers`, `ports-context`, adapters, `@supertool/ui` and a lower-layer `ui` or `lib` in `api`; adapters, `next/headers`, `next/cache`, `@hey-api/*` and `better-auth` in `ui` | `model-imports-react`, `model-imports-next-intl`, `lib-imports-react`, `lib-imports-vitest`, `api-imports-react-hook`, `surface-lib-imports-react`, `model-imports-port-value`, `model-imports-lower-layer-ui`, `api-imports-adapter`, `ui-imports-next-headers`, `ui-imports-unlisted-vendor`, `api-imports-unlisted-vendor`, `model-imports-state-library` | `model-imports-zod`, `api-imports-react-cache`, `ui-imports-next-intl`, `lib-imports-primitives`, `lib-test-imports-vitest`, `ui-imports-listed-vendors`, `api-imports-action-helpers`, `ui-test-imports-test-tools` |
| 12 | `slice-boundaries/no-barrel-files` | An `index.*` file in a layer package; a file whose only statements are imports and re-exports | `slice-index`, `segment-index`, `reexport-only-file`, `import-then-export-file` | `file-with-own-export` |
| 13 | `surfaces-boundaries/no-state-no-transport` | In `surfaces`: a store (`zustand`, `effector`), a context definition (`createContext`, `createStrictContext`), a `'use server'` directive (file or function), a call of a method of a binding typed with a port type (a parameter, a destructured prop, a prop of `FC<Props>`), a value import from an `api` segment | `surface-creates-store`, `surface-creates-context`, `surface-creates-strict-context`, `surface-use-server`, `surface-use-server-file`, `surface-calls-port-method`, `surface-calls-port-method-through-fc-props`, `surface-imports-api-reader` | `surface-local-use-state`, `surface-passes-port-prop` |
| 14 | `state-boundaries/no-effector` | Any import, re-export, `require` or dynamic import of `effector`, `effector-*` or `@effector/*`, repo-wide (T-15) | `import-effector`, `import-effector-react`, `require-effector`, `dynamic-import-effector`, `reexport-effector` | `import-zustand-in-model` |
| 15 | `state-boundaries/segment-store` | A `zustand` import outside `features/*/model`, repo-wide | `store-in-ui`, `store-in-entity`, `store-in-widget`, `store-in-surface`, `store-in-app-shell`, `store-in-app` | `store-in-feature-model` |
| 16 | `adapter-boundaries/process-env` | `process.env` (including `globalThis.process.env`, destructuring, `import { env } from 'node:process'`, `process` imported under another name, `import.meta.env`) outside `adapter-env` and root-level `*.config.ts` files, that is a config file outside every `src/` directory (T-48) | `feature-reads-env`, `destructured-env`, `global-this-env`, `import-meta-env`, `node-process-env-import`, `default-process-import`, `namespace-process-import` | `adapter-env-reads-env`, `next-config-reads-env`, `process-import-without-env` |
| 17 | `adapter-boundaries/web-storage` | `localStorage` / `sessionStorage` in every form (`window.`, `globalThis.`, bare, destructured from a global object) outside `packages/adapters/key-value-store`, which does not exist yet | `bare-local-storage`, `window-session-storage`, `global-this-local-storage`, `destructured-storage`, `other-adapter-storage` | `no-storage-use`, `adapter-key-value-store` |
| 18 | `adapter-boundaries/cookies` | `document.cookie` everywhere; `next/headers` outside `app-shell/src/composition` (this rule owns `next/headers`; row 23 skips it) | `document-cookie-read`, `document-cookie-write`, `feature-imports-next-headers`, `app-route-imports-next-headers` | `composition-imports-next-headers` |
| 19 | `adapter-boundaries/backend-sdk` | `@hey-api/*`, `sdk.gen`, `client.gen` and the generated runtime (`generated/client`, `generated/core`) outside `adapter-backend-api`; a `fetch(` whose URL has a static `/api/` part, anywhere. The generated types (`types.gen`) are not the SDK. The generator's own config, `openapi-ts.config.{ts,mts,cts,js,mjs}` at a package root, may import `@hey-api/*` and nothing else of the SDK; a raw `fetch` there still counts (T-76) | `feature-imports-sdk`, `feature-imports-hey-api`, `raw-fetch-api`, `app-shell-imports-sdk`, `openapi-ts-config-raw-fetch`, `nested-openapi-ts-config-imports-hey-api` | `adapter-imports-sdk`, `feature-imports-api-contract-types`, `openapi-ts-config-imports-hey-api` |
| 20 | `adapter-boundaries/auth-sdk` | Any `better-auth` or `@better-auth/*` entry outside `adapter-auth` | `feature-imports-better-auth-react`, `proxy-imports-better-auth-cookies` | `adapter-auth-imports-better-auth` |
| 21 | `adapter-boundaries/ui-vendors` | `@base-ui/*` and `@radix-ui/*` (one entry, so the rule holds before and after DEP-09d) and `sonner` outside `@supertool/ui`; `recharts` outside `features/*/ui`; `next-themes` outside `app-shell` and `widgets/*/ui` (this rule owns `next-themes`; row 23 skips it); `react-hook-form` and `@hookform/*` outside `ui` segments; `lucide-react` outside `ui` segments and `@supertool/ui` (T-50) | `feature-imports-base-ui`, `feature-imports-radix-ui`, `feature-imports-sonner`, `model-imports-rhf`, `surface-imports-recharts`, `feature-imports-next-themes`, `model-imports-lucide` | `ui-imports-base-ui`, `shared-ui-imports-base-ui`, `feature-ui-imports-recharts`, `widget-ui-imports-next-themes` |
| 22 | `adapter-boundaries/console` | `console.*` (including `globalThis.console`, destructuring, `import … from 'node:console'`) outside `adapter-error-reporter`; scripts are outside the frontend scope (T-46) | `feature-console-error`, `global-this-console`, `destructured-console` | `adapter-console` |
| 23 | `next-boundaries/allowed-modules` | A Next.js or next-intl module outside its row of [§6](#6-nextjs-imports); a `next/*` or `next-intl/*` module without a row is allowed only in `i18n-navigation` (T-45). `next/headers` is row 18, `next-themes` row 21. Route files are the Next.js special files (`page`, `layout`, `error`, `route`, …) under `src/app` | `core-imports-next`, `ui-kit-imports-next-link`, `model-imports-next-navigation`, `feature-ui-imports-next-cache`, `lib-imports-next-outside-i18n-navigation`, `adapter-imports-next` | `feature-api-imports-next-cache`, `feature-ui-imports-next-navigation`, `i18n-navigation-imports-next-intl`, `route-file-imports-next` |
| 24 | `next-boundaries/use-server-placement` | A `'use server'` directive, file-level or inline, outside `app-shell/src/server-actions` (T-40) | `feature-ui-use-server`, `surface-use-server`, `inline-use-server-in-component` | `app-shell-server-action` |
| 25 | `next-boundaries/server-only-marker` | An `api` segment file, or an entry of `app-shell/src/composition/` with the word `server` in its name (`create-server-ports.ts`, `server/`), without `import 'server-only'`; tests and `.d.ts` files are exempt | `api-reader-without-marker`, `server-composition-without-marker`, `server-factory-without-marker` | `api-reader-with-marker`, `api-test-without-marker`, `shared-composition-without-marker` |
| 26 | `strict-context/no-direct-create-context` | `createContext` from `react` (named, aliased, namespace or default-import form, or re-exported) outside `packages/shared/lib/src/strict-context/` | `named-create-context`, `react-dot-create-context`, `aliased-create-context`, `namespace-create-context` | `create-strict-context` |
| 27 | `slice-boundaries/hook-reactions` | A hook (`use[A-Z]…`) in a private directory that reacts itself instead of taking `onSuccess` / `onError`: `push`, `replace`, `back`, `forward` or `refresh` of a `useRouter()` result; `redirect`, `permanentRedirect` or `notFound`; `toast`; `alert`; a write to `location` | `private-hook-calls-router-push`, `private-hook-shows-toast` | `private-hook-takes-callbacks`, `public-action-hook-navigates` |
| 28 | `contour/no-unsanctioned-disable` | A disable comment (`oxlint-disable` or `eslint-disable`, with `-next-line` or `-line`, as a line or block comment) without a rule list, anywhere; one that names an architecture rule without an allow-list entry for that rule and file; an allow-listed one that suppresses nothing | `blanket-block-file-level`, `blanket-next-line`, `blanket-line`, `blanket-eslint-block`, `disable-architecture-rule`, `file-level-disable`, `line-disable`, `rule-list-disable`, `disable-self`, `disable-rule-not-written-yet`, `disable-suppresses-nothing`, `allow-listed-for-another-rule` | `allow-listed-disable`, `ordinary-rule-disable`, `reason-mentions-architecture-rule`, `prose-mentions-directive` |
| 28a | `contour/config-severity` (script, not a rule) | In `packages/lint-config/configs/architecture.json`: a registered rule that is missing or not at `error`, a rule that is not registered, an override that touches an architecture rule, an own `ignorePatterns` list | `lowered-severity`, `rule-switched-off`, `rule-not-configured`, `override-lowers-severity`, `unregistered-rule`, `own-ignore-patterns` | `every-rule-error` |
| 29 | `contour/suppressions-descend` (script, not a rule) | A violation count per package and rule above its limit in `packages/lint-config/architecture-limits.json`, or without a limit; a count below its limit, until the limit is lowered; a limit for an unknown package or rule; a limit that is not an integer of 1 or more (T-62); on a pull request, a limit higher than in the base branch (`--compare-limits`, unit-tested in `contour/base-limits.test.mjs`) | `grown-count`, `missing-limit`, `stale-limit`, `stale-limit-all-fixed`, `moved-between-rules`, `unknown-package`, `unknown-rule`, `zero-limit`, `fractional-limit` | `equal-count`, `empty-limits` |

### API (ARCH-11)

| # | Rule ID | Forbids | `bad` fixtures | `good` fixtures |
| --- | --- | --- | --- | --- |
| 30 | `api-boundaries/layer-direction` | In `apps/api` outside tests (`*.spec.ts`, `test/`): a controller importing a repository; a service importing a controller; `drizzle-orm` imported outside `*.repository.ts` and `src/database/`; a file in `src/modules/` or `src/shared/` other than a repository importing `src/database/`, except `src/database/schemas/enums` (the enum values of DTOs). The composition root (`src/app/`, `src/main.ts`, the other entry files) may import `src/database/` | `controller-imports-repository`, `service-imports-controller`, `service-imports-drizzle`, `controller-imports-db-client`, `service-imports-database-helper`, `bootstrap-imports-drizzle`, `dynamic-import-of-drizzle` | `controller-imports-service`, `repository-imports-drizzle`, `database-imports-drizzle`, `dto-imports-db-enum`, `app-module-imports-database-module`, `integration-test-imports-drizzle`, `frontend-imports-drizzle` |
| 31 | `api-boundaries/module-isolation` | A file of `apps/api/src/modules/<a>` (tests included) importing a file of `modules/<b>` other than a `*.module.ts` or `*.service.ts` directly in `modules/<b>/`. Whether the module really exports that service is left to Nest, which fails at boot | `module-imports-foreign-repository`, `module-imports-foreign-dto-internals`, `module-imports-foreign-nested-service` | `module-imports-foreign-service`, `module-imports-foreign-module`, `module-imports-own-internals`, `app-module-imports-modules` |
| 32 | `api-boundaries/explicit-inject` | A constructor parameter of an `@Injectable` / `@Controller` class without `@Inject(X)`; a constructor parameter typed by a name imported with `import type` (declaration or inline) unless a different token drives its `@Inject` (`@Inject(DRIZZLE) db: Database`). SWC erases type-only imports, tsc does not | `constructor-param-without-inject`, `type-import-of-injectable`, `inline-type-import-of-injectable`, `plain-param-without-inject` | `explicit-inject`, `symbol-token-type-import`, `plain-class-without-inject` |
| 33 | `api-boundaries/money-string` | A property of a class in a `*.dto.ts` file whose name has a money word (`amount`, `total`, `income`, `expense`, `net`, `balance`, …) and no count word (`count`, `rows`, `created`, …), when its TypeScript type is `number` (also in a union or array), it carries `@IsNumber()` / `@IsInt()`, or `@ApiProperty` declares a number type. A count that is named like money is listed in the rule's `countPropertyList` `{ file, property, reason }` in `configs/architecture.json` (today `PaginationMetaDto.total`). AST check, not a metadata test: every DTO property has an explicit type and decorators (no Swagger CLI plugin), so the type is visible in the syntax | `dto-amount-number`, `dto-total-nullable-number`, `dto-amount-openapi-number`, `dto-amount-number-validator` | `dto-amount-string`, `dto-count-number`, `listed-count-property`, `money-number-outside-dto` |
| 34 | `api-boundaries/shared-imports` | A file of `apps/api` (tests included) importing any `@supertool/*` package except `@supertool/core` and `@supertool/config` (T-44). | `api-imports-ui`, `api-imports-adapter`, `api-imports-shared`, `api-test-imports-widget`, `api-spec-imports-ui` | `api-imports-config`, `api-imports-core`, `frontend-imports-ui` |
| 34a | `api-boundaries/openapi-enum-name` | In `apps/api/src` outside tests: an object with the key `enumName` whose value is not a member of `OPENAPI_ENUM_NAME` (`src/shared/constants/openapi-enum-name.ts`). An enum without `enumName` is not reported | `enum-name-string-literal`, `enum-name-own-constant`, `enum-name-shorthand` | `enum-name-from-map`, `enum-name-in-spec`, `enum-name-outside-api` |
| 34b | `api-boundaries/process-env` | In `apps/api/src` outside tests: `process.env`, also destructured, imported from `node:process` or read from `process` under another name, anywhere but in `src/app/env.schema.ts`. The files next to `src/` (`drizzle.config.ts`, `vitest.setup.ts`) run outside the app and are exempt | `service-reads-env`, `service-imports-env`, `service-imports-process`, `seed-destructures-env` | `env-schema-reads-env`, `tests-set-env`, `tool-config-reads-env` |
| 34c | `api-boundaries/no-dto-jsdoc` | A JSDoc comment (`/** … */`) in a `*.dto.ts` file of `apps/api`: without the `@nestjs/swagger` CLI plugin it never reaches the contract | `jsdoc-on-property`, `jsdoc-on-class` | `description-in-decorator`, `jsdoc-outside-dto` |

### Code conventions (ARCH-02e)

Prose conventions of `.claude/rules/*.md` and the root `AGENTS.md` that a machine can check without type information (T-85). Rows 35–37 and 40a apply to every linted file, rows 38–40 to files under `apps/` and `packages/`. The conventions that a built-in oxlint rule covers are in the ordinary configs instead (`pnpm lint`): `import/no-default-export` (framework entry files exempt), `typescript/consistent-type-assertions` with `assertionStyle: never` (tests exempt), `no-warning-comments`, and `no-restricted-imports` of `redirect`, `usePathname` and `useRouter` from `next/navigation` in `apps/money-tracker`, `packages/app-shell`, `packages/features`, `packages/widgets` and `packages/surfaces`.

| # | Rule ID | Forbids | `bad` fixtures | `good` fixtures |
| --- | --- | --- | --- | --- |
| 35 | `code-conventions/component-fc-type` | In a `.tsx` file, a PascalCase `const` arrow or function expression without a type annotation whose first parameter carries a type (`(props: Props)`, `({ … }: Props)`); type it as `FC<Props>`. The same function inside `memo(…)` or `forwardRef(…)` counts too, unless the call has type arguments. A generic component (`<T extends ElementType>`) is exempt: `FC` cannot be generic | `typed-props-parameter`, `typed-destructured-props`, `inline-props-type`, `memo-typed-props`, `forward-ref-typed-props`, `memo-around-forward-ref` | `fc-typed-component`, `memo-fc-typed`, `forward-ref-type-arguments`, `other-wrapper-call`, `generic-polymorphic-component`, `camel-case-helper`, `typed-parameter-outside-tsx`, `upper-snake-case-function` |
| 36 | `code-conventions/no-enum` | A TypeScript `enum`, `const enum` or `declare enum` | `enum-declaration`, `const-enum`, `declared-enum` | `as-const-object` |
| 37 | `code-conventions/translations-namespace` | A string literal, or a template literal without an expression, as the namespace of `useTranslations` / `getTranslations` (also the `namespace` property of the object form) | `string-namespace`, `template-literal-without-constant`, `get-translations-string`, `get-translations-object-namespace` | `namespace-constant`, `nested-namespace-template`, `object-namespace-constant`, `root-translations` |
| 38 | `code-conventions/directory-case` | A directory that is not kebab-case; hidden directories (`.storybook`) and Next.js route segments (`[param]`, `[...slug]`, `(group)`, `@slot`) under `src/app` are exempt | `camel-case-directory`, `pascal-case-directory`, `snake-case-directory`, `route-segment-outside-app-router` | `kebab-case-directories`, `next-route-segments`, `hidden-directory`, `outside-workspace` |
| 39 | `code-conventions/pascal-case-file` | A PascalCase file name that does not end in `.tsx` (PascalCase is for a component file and its co-located test and story; the file name's own case is `unicorn/filename-case`) | `pascal-case-context-file`, `pascal-case-hook-file` | `component-file`, `component-test-and-story`, `kebab-case-file` |
| 40 | `code-conventions/test-file-suffix` | `*.test.*` in `apps/api`; `*.spec.*` in the other apps and packages, except the Playwright specs of `apps/e2e` | `spec-in-frontend-package`, `spec-in-frontend-app`, `test-in-api` | `test-in-frontend-package`, `spec-in-api`, `playwright-spec-in-e2e`, `test-in-lint-config` |
| 40a | `code-conventions/no-explanatory-comment` | A comment in a `.ts` or `.tsx` file, except a JSDoc block and a comment for a tool (`oxlint-…`, `@ts-…`, `@vitest-…`, `/// <…>`) | `line-comment`, `block-comment`, `trailing-comment`, `jsx-comment` | `jsdoc`, `tool-comment`, `script` |

Not machine-checked, held by review and by the `feature-slice` skill: "a business decision lives in `model`, not in a component", "a handler that chains two port calls belongs in `api` or `model`", "server data is not copied into a store", "each slice reads only its own message namespace".

## 15. Capabilities and behaviour specs

The current behaviour of the product is written down per **capability** in `docs/specs/<capability>/spec.md` (T-56): requirements in SHALL wording, scenarios in GIVEN / WHEN / THEN, every scenario backed by a test. A capability is a user-facing area, not a slice: several slices and one or more surface entries serve one capability. The one exception is `operations` (T-100, see the notes). The format of a spec and the change and archive workflow are defined in `docs/sdd/spec.md` §9 (T-39); this section only fixes which code belongs to which capability.

| Capability | Feature slices | Surface entries |
| --- | --- | --- |
| `auth` | `auth` (sign-in, sign-up, sign-out) | `auth`: `SignInScreen`, `SignUpScreen` |
| `onboarding` | `onboarding` | `onboarding`: `OnboardingScreen` |
| `diary` | — (the start page; its day is `food-diary`) | `diary`: `DiaryScreen` |
| `dishes` | `dishes-manage` | `dishes`: `DishesScreen` |
| `recipes` | `recipes-list`, `recipe-view`, `recipe-form`, `recipe-delete` | `recipes`: `RecipesScreen`, `RecipeNewScreen`, `RecipeScreen`, `RecipeEditScreen`, `RecipeNotFoundScreen` |
| `food-diary` | `diary-manage`, `diary-week` | `diary`: `DiaryScreen`, `week`: `WeekScreen` |
| `dashboard` | `analytics` (the cards, recent transactions, the dashboard's period and type filters) | `dashboard`: `DashboardScreen` |
| `transactions` | `transactions-list`, `transactions-by-category`, `transaction-form`, `transaction-delete`, `bulk-delete`, `period-select` | `transactions`: `TransactionsScreen`, `TransactionNewScreen`, `TransactionEditScreen`, `TransactionsByCategoryScreen`, `CategoryTransactionsScreen` |
| `import-export` | `transactions-import`, `transactions-export` | `transactions`: `TransactionsImportScreen`; the export menu on the list screens |
| `categories` | `categories-manage` | `categories`: `CategoriesScreen`, `CategoryNewScreen`, `CategoryEditScreen` |
| `settings` | `profile`, `delete-account`, `auth` (the change-password entry only) | `settings`: `SettingsScreen` |
| `navigation` | — (widget `app-frame`: sidebar and mobile drawer navigation, theme switch, locale switch, user menu) | every authenticated screen, through the frame |
| `recurring-transactions` | `recurring-transactions-list`, `recurring-transaction-form`, `recurring-transaction-manage`, `bulk-delete` | `recurring-transactions`: `RecurringTransactionsScreen`, `RecurringTransactionNewScreen`, `RecurringTransactionEditScreen` |
| `operations` | — (code in `apps/api`: the health endpoint, the checks of the configuration at start-up) | — |
| — (no spec while it is a static page) | — | `landing`: `LandingScreen` |

Notes on the mapping:

- A slice that serves two capabilities documents each behaviour in the capability where the user meets it: `auth`'s change-password form is specified under `settings`; the import flow embedded in onboarding's categories step is specified under `onboarding`, with a reference to `import-export` for the flow itself.
- `period-select` (the month navigator) is listed under `transactions` because the three transaction list screens are its only consumers; the dashboard's own period selection is part of `analytics`. First-run auto-fit (`entities/period`) is specified where the user observes it.
- Entities have no spec of their own: their rules show up as scenarios of the capabilities that use them.
- `navigation` (T-57) covers the widget `app-frame`, which is not a feature slice: the frame is present on every authenticated screen, so its behaviour does not belong to `settings` or to any single screen's capability. Its baseline spec was written by ARCH-09 `09a`.
- `operations` (T-100) is not a user-facing area: it covers the behaviour of the API that starting and monitoring it depends on, which no screen shows and which therefore fits no other capability. It holds the health endpoint and the checks of the configuration at start-up (the auth rate limit, the time zone). The stories that change this behaviour add its requirements.

**Where the baselines came from.** Each slice PR of ARCH-07 and ARCH-08 wrote the baseline spec of the behaviour it moved: behaviour unchanged, only documented, each scenario pointing at a test. New behaviour is added by the change folder of its story.

## 16. Daily rules

Where does new code go?

| What you have | Where it goes |
| --- | --- |
| A component whose data all arrives through props, with no domain type | `@supertool/ui` |
| A type, pure rule, shared read or UI atom of a domain concept that two or more slices use | `entities/<concept>` |
| A self-contained user scenario | `features/<scenario>`, its own slice |
| A block that needs domain data or ports, coordinates two or more features or is layout chrome, and is used by two or more surfaces | `widgets/<block>` — all three, or it is something else |
| What a page reads, parses or redirects on before it renders | `app-shell/src/page-loaders/` (T-152) |
| A screen that a route file points at | `surfaces/<screen-group>/ui/<Screen>` |
| A value that differs per tool; a route file | `apps/<tool>` |
| A hook | Next to its purpose: the `ui` segment of its slice; a non-domain React helper used by two slices goes to `@supertool/lib` as its own small library. There is no `hooks/` directory |
| A sequence of steps, a decision, a validation rule | `model` (pure) or `api` (when it touches a port). Never inline in a component |

Standing rules:

1. **One slice never imports another.** Shared data and types move down to `entities`; two slices that must work together are composed by the surface through props and slots.
2. **Vendors and globals only through a port.** Env, the API, auth, and (when they appear) storage and cookies. A new port needs a row in [§5](#5-ports-and-adapters) first.
3. **Dependencies are parameters.** `model`, `lib` and `api` receive what they need in their signature; `usePorts()` appears only in the smallest client leaf.
4. **A hook that holds logic does not decide what the user sees.** It takes `onSuccess` / `onError`; the component reacts.
5. **Server data is not copied into client state.** It arrives as props and is refreshed by revalidation.
6. **Rule of two.** Code moves to a shared home (`entities`, `widgets`, `@supertool/lib`, `core/primitives`) when the second real consumer appears, not before.
7. **Behaviour is specified.** A PR that adds or changes behaviour updates the capability's `docs/specs/<capability>/spec.md` and the tests behind its scenarios, following `docs/sdd/spec.md` §9.
8. **Knowledge delta.** A code PR that changes how the system is built updates the living docs in the same PR: this document, the nested `AGENTS.md` of every package it touches, and `docs/modernization/decisions.md` when it takes or changes a decision. A PR with nothing to update states `Knowledge delta: none` in its body. (`docs/sdd/spec.md` §9.4.)
9. **A rule exists when its fixture fails** (T-08). A new invariant gets a row in [§14](#14-lint-rules-arch-02-and-arch-11), a rule and a `bad` fixture, or it is listed as review-only.
