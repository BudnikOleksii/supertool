# ARCH-01 — open questions for the human

Working file for the ARCH-01 interview. **Delete before the PR**; each answer is folded into [target-architecture.md](target-architecture.md) (and, where it is a binding decision, into `docs/modernization/decisions.md`).

Ordered by impact: the first questions change package shape or many files, the last ones are local. Every question stands alone: context, options, the draft's recommendation and what waits on the answer. The draft document already assumes the recommended option everywhere and marks the place with the question's tag.

Facts quoted here come from [inventory.md](inventory.md) (`main` at `fc075f3`).

---

## OPEN-Q1 — How do server functions inside a slice get their ports?

**Context.** The app is server-first: 17 `'use server'` mutations and 11 `cache()` readers, all in `apps/money-tracker/src/actions/`, and each one builds its own API client from `cookies()`. In the target they move into slices, and they need `BackendApi` from the server composition root. That root (`getServerPorts()`) lives in `app-shell`, because only `app-shell` may import adapters (T-06) — and a feature may not import `app-shell` (upward import). ws3 and the ARCH-08 card say "server actions live in the slice's `api/` segment" but do not say how they reach the ports. pdfaid does not answer this for us: it has almost no server actions.

**Options.**

- **A — Factory in the slice, binding in `app-shell`, props downward.** `features/<slice>/api` exports `createXAction(ports)` and `fetchX(api, params)`. A `'use server'` file in `app-shell/src/server-actions/` binds the factory to `createServerPorts()`. The route file gets the ports and the bound actions and passes them through the surface to the feature as props.
  - For: no new edge, no new package, T-06 holds as written; every dependency is visible in a signature; component tests pass a fake function as a prop instead of mocking a module (58 test files use `vi.mock` today).
  - Against: two files per mutation; props threaded route → surface → feature; `app-shell` gains one bindings file per slice with mutations (10 slices).
- **B — A server composition package that `api` segments may import.** Move the server root into its own package (for example `@supertool/server-ports`), allow `features/*/api` and `entities/*/api` to import it. An action is one `'use server'` file in the slice that starts with `const { backendApi } = await getServerPorts()`.
  - For: one file per action, no prop threading, matches the wording of ws3 literally.
  - Against: T-06 changes ("only `app-shell` imports adapters" becomes "only the composition packages"); slices transitively depend on adapters; a service locator inside `api`; tests go back to module mocks.
- **C — A registration slot.** `@supertool/lib` declares `getServerPorts()` backed by a global slot; `app-shell` registers the factory at server start (`instrumentation.ts`).
  - For: one file per action and no new edge on paper.
  - Against: hidden global state; depends on Next.js module-layer and start-up ordering details (server actions and RSC render run in different bundle layers); fails at runtime, not at lint time.

**Recommendation: A.** It is the only option that keeps the rule "everything that holds logic receives its dependencies as parameters" without an exception, and its cost (boilerplate) is the kind agents absorb cheaply while its benefit (no module mocks, no hidden wiring) is the kind agents need. If the threading proves too heavy in the reference slice (ARCH-07), B is the fallback and costs one decision edit.

**Blocks.** ARCH-02 (`next-boundaries/use-server-placement`, the package map), ARCH-05 (`app-shell` skeleton), ARCH-07 (the reference slice and skill templates), ARCH-08 (every slice with a mutation).

---

## OPEN-Q2 — What shape does the backend port have?

**Context.** T-16 puts the generated SDK (`*ApiService` classes, 23 operations in 4 tags + health) in `adapter-backend-api` and the generated types in `core/api-contract`. The ARCH-05 card leaves open "the `BackendChannel` port, or per-domain gateways".

**Options.**

- **A — One port, one member per OpenAPI tag.** `BackendApi { transactions, categories, analytics, users }`; each member is a hand-written interface (23 methods in total) in terms of `api-contract` types; methods resolve with data or throw `AppError`. The adapter implements each method with the matching SDK call. Slices call the port directly from `api`; there is no per-slice gateway layer.
  - For: typed in domain terms; one fake per tag serves every slice; no per-slice gateway/fake/hook trio; hard rule 2 stays simple ("API only through `BackendApi`").
  - Against: the interface repeats the SDK's operation list by hand (kept honest by the compiler: the adapter must satisfy it).
- **B — A generic `BackendChannel`** (`request(method, path, options)`) plus a typed gateway in every slice's `api`.
  - For: tiny port; closest to pdfaid.
  - Against: slices would spell URL paths by hand, which is exactly what the generated client exists to prevent; the SDK in the adapter would go unused.
- **C — One port per consuming slice** (`TransactionFormGateway`, `AnalyticsGateway`, …), all implemented in the adapter.
  - For: each slice sees only what it uses.
  - Against: about 14 ports for 22 operations; the adapter must know every slice; shared reads need duplicate methods.

**Recommendation: A.** The API is already cut by domain, the app has one backend, and the per-slice gateway layer would be ceremony here.

**Blocks.** ARCH-04 (`core/ports` shape), ARCH-05 `05c`, ARCH-06 (entity readers), ARCH-07.

---

## OPEN-Q3 — How will a second tool share the layer packages?

**Context.** supertool is a platform: Money Tracker today, more tools later. ws3 names one package per layer (`@supertool/features`, …). In pdfaid every tenant shows the same screens, so shared layers are natural; supertool's tools will have different domains, so `@supertool/features` would hold `transactions-list` next to, say, `habit-streak`.

**Options.**

- **A — One set of layer packages, flat slices, decide again at tool #2.** Keep ws3 as is. Record the trigger: when the second tool's first slice is planned, reopen this question.
  - For: nothing to build now; no speculative structure; the lint contour is simpler with one package per layer.
  - Against: a later split means moving slices between packages (mechanical, lint-guided).
- **B — Per-tool layer packages now** (`packages/money-tracker/{entities,features,surfaces}`, platform-wide `packages/{app-shell,widgets,shared,adapters}`).
  - For: tool isolation enforced from day one (tool A can never import tool B).
  - Against: more packages and map entries for a boundary nobody can cross yet; platform-vs-tool placement must be decided for every entity now (is `session` platform?).
- **C — One set of packages, tool prefix in slice names** (`money-tracker-transactions-list`).
  - For: cheap, greppable.
  - Against: long names; no enforcement behind the prefix.

**Recommendation: A**, with one cheap guard now: `session` and `auth` are written with no Money Tracker knowledge, since they are the obvious platform slices.

**Blocks.** ARCH-02 `02b` (package map), every package-creating card. Low risk to defer; high cost to choose B and regret it.

---

## OPEN-Q4 — Approve the re-cut slice list?

**Context.** The inventory contradicts the ws3 draft list in five places (target doc §12, "Where the inventory contradicts the ws3 draft"). The draft doc proposes 14 features, 4 entities, 1 widget, 7 surfaces. The individual deltas:

1. `transaction-entry` + `transaction-edit` → **`transaction-form`** (one form, hook and schema serve both routes today) + **`transaction-delete`**.
2. Feature `category-picker` → **entity UI** `entities/category/ui/CategoryPicker` (two features import it; a feature may not import a feature).
3. Five `analytics-*` slices → **one `analytics`** slice with a public entry per card (48 files; the cards share period params, formatter and filter bar).
4. `auth` + `change-password` → **one `auth`** slice (shared schema, error map and client).
5. Ten per-route surfaces → **seven** screen-group surfaces with one public entry per route; widgets shrink to **`app-frame`** only.

**Options.**

- **A — Accept all five.**
- **B — Accept, but keep analytics as five slices.** For: five independent units for parallel migration and for future per-card evolution. Against: shared dashboard helpers must move to an entity or be duplicated; five skeleton slices of 3–4 source files.
- **C — Keep the ws3 list.** Against: deltas 1, 2 and 4 would need cross-slice imports or duplicated code on day one.

**Recommendation: A.** Deltas 1, 2 and 4 are forced by the no-cross-import rule; 3 and 5 are sizing choices and can be split later without touching other slices.

**Blocks.** ARCH-06 (entity list), ARCH-08 (the per-slice cards), ARCH-09 (surface and widget units).

---

## OPEN-Q5 — How does `apps/api` consume the values it shares with the frontend?

**Context.** `apps/api` imports 13 `constants/*` modules, `object-values-union` and `full-name` from today's `@supertool/shared` (built to `dist`, exposed through an `exports` map). Memory `shared-constants-no-duplication` requires one source for limits such as pagination bounds. After the split these files land in `@supertool/config` and `@supertool/core`. The frontend packages are otherwise consumed as TypeScript source (`@supertool/ui/src/...`), which Nest cannot import.

**Options.**

- **A — `core` and `config` are dual packages.** Both are built with `tsc` to `dist`; an `exports` map resolves the one import shape `@supertool/core/src/<path>` to source types and built JavaScript. The API may import these two packages and no other frontend-stack package (lint rule `api-boundaries/shared-imports`).
  - For: one home per value; one import shape repo-wide, so the path-based lint rules need no special case; `core` being dependency-free makes it safe for Nest.
  - Against: `core` and `config` need a build step before dev (as `shared` does today); the `exports` mapping needs a short spike in ARCH-04.
- **B — A separate `@supertool/contract` package** for everything the API and the frontend share (limits, error codes, generated types), outside the FSD stack.
  - For: the API never sees a "frontend" package name.
  - Against: a fifth shared package whose content overlaps `core/api-contract` and `config`; two homes for constants to choose between.
- **C — The API keeps importing a slimmed `@supertool/shared`.**
  - Against: the legacy package never dies; ARCH-10 cannot close.

**Recommendation: A.**

**Blocks.** ARCH-04 (`04b`, `04c`), ARCH-11 (rule 34), DEP-03 is unaffected.

---

## OPEN-Q6 — Where does the locale-aware navigation wrapper live?

**Context.** `packages/next-shared/src/i18n/navigation` wraps next-intl's `createNavigation` (`Link`, `redirect`, `useRouter`, `usePathname`). 41 source files in features-to-be, the shell and the app import it. It must sit below `features`, and it imports `next-intl/navigation` and therefore Next.js. ws3 gives `lib` only strict-context, ports-context and `ActionState`.

**Options.**

- **A — `@supertool/lib/src/i18n-navigation/`**, as the one directory of `lib` allowed to import Next.js and next-intl (rule `next-boundaries/allowed-modules`).
  - For: no new package; the exception is one directory and machine-checked.
  - Against: `lib` gains `next` and `next-intl` as dependencies.
- **B — A dedicated package `@supertool/navigation`** in the `shared` layer.
  - For: `lib` stays framework-free.
  - Against: a fifth `shared` package for four files.
- **C — A `Navigation` port** with an adapter.
  - Against: `Link` is a component and `useRouter` a hook; wrapping the framework's router behind a port is the kind of abstraction T-19 warns about.

**Recommendation: A.**

**Blocks.** ARCH-04 `04d`, ARCH-02 rule 23.

---

## OPEN-Q7 — Create the `ErrorReporter` port now, or when a real sink exists?

**Context.** There is one `console.error` in the frontend (`on-translate-error.ts`). Server actions map every unexpected failure to the `UNKNOWN` code and log nothing. The project rule is "no external telemetry". ARCH-05 lists `05-error-reporter` ("console now").

**Options.**

- **A — Now, minimal.** `ErrorReporter { report(error, context?) }`, a console adapter, a `console.*` ban outside it. The backend adapter reports unexpected failures once before throwing.
  - For: closes the silent-failure gap at the single place where every backend error passes; the ban rule has a target from day one; a later sink is a one-package change.
  - Against: a port with one trivial implementation.
- **B — Later.** No port; keep the one `console.error`; add the port with the first real sink.
  - For: less to build.
  - Against: the `console` ban cannot be written without an exception list; unexpected failures stay invisible.

**Recommendation: A.**

**Blocks.** ARCH-05 `05b`, ARCH-02 rule 22, the `createBackendApi` factory signature.

---

## OPEN-Q8 — Segment direction inside a slice: `ui → api → model → lib`?

**Context.** ws3 copies pdfaid's order `ui → model → api → lib`: there `model` holds client orchestration that calls a gateway in `api`. In supertool the server action is the entry: it validates input with a zod schema from `model`, calls the port and maps the outcome. Nothing in `model` calls `api`; `api` needs `model`.

**Options.**

- **A — `ui → api → model → lib`.** `model` is the innermost core (no React, no Next.js, no ports); `api` is the server edge around it.
  - For: matches every one of the 28 server functions today; `model` stays the most testable segment.
  - Against: differs from pdfaid, so its templates cannot be read one to one.
- **B — `ui → model → api → lib`** (ws3). Schemas that actions need would have to live in `api` or `lib`, or `api` would hold only raw port calls and `model` the action logic — which would put `revalidatePath` and `ActionState` mapping into `model`.
- **C — No fixed order between `api` and `model`.** Against: `segment-direction` stops catching cycles between them.

**Recommendation: A.**

**Blocks.** ARCH-02 `02c` (`segment-direction`, `segment-imports`), ARCH-07 templates.

---

## OPEN-Q9 — `process.env` in `next.config.ts`

**Context.** `apps/money-tracker/src/env.ts` parses `API_URL` with zod and is imported only by `next.config.ts`, which bakes the value into the `/api/*` rewrite at build time (memory `next-standalone-rewrite-buildtime`). The rule "`process.env` only in `adapter-env`" would flag it, and an app may not import an adapter.

**Options.**

- **A — Allow-list root config files.** `process.env` is allowed in `adapter-env` and in `*.config.ts` files at a package root; `next.config.ts` keeps a local parse of the one variable it needs.
  - For: build-time config is not application code; no cross-package import from a config file that Next.js loads with its own TypeScript loader.
  - Against: the `API_URL` schema exists twice (adapter and config file).
- **B — `app-shell` exports a `createToolNextConfig()` factory** that reads env through `adapter-env`.
  - For: one schema; also removes the hand-written `transpilePackages` list from each tool app.
  - Against: `next.config.ts` importing workspace TypeScript source is not guaranteed to load; needs a spike.
- **C — `adapter-env` may be imported by `next.config.ts` only.** Against: an exception to "only `app-shell` imports adapters", and the same loader risk as B.

**Recommendation: A** now; B is worth a follow-up card once a second tool app exists and the duplicated `next.config.ts` hurts.

**Blocks.** ARCH-02 rule 16, ARCH-05 `05a`.

---

## OPEN-Q10 — Where do messages live, and how are namespaces cut?

**Context.** 13 namespaces per locale in `apps/money-tracker/messages/{en,uk}/`, cut mostly per page (`transactionsPage`, with sub-trees such as `bulkDelete`). The CI key-parity gate reads these folders. Slices will live in packages, but a namespace must still be registered in the app's loader.

**Options.**

- **A — Messages stay in the app; one namespace per owner** (feature, widget, surface, entity with UI) plus `common`. A slice migration moves its keys into its own file in both locales.
  - For: the parity gate, the loader and hard rule 4 are unchanged; a tool owns its copy; a slice's strings are one file.
  - Against: the slice's code and its strings are in different packages.
- **B — Message JSON co-located in the slice** (`features/src/<slice>/messages/{en,uk}.json`), merged by the app's loader.
  - For: a slice is self-contained.
  - Against: a fifth directory in a slice (contradicts "exactly four segments"); the parity gate and loader must be rewritten; a second tool could not reword a shared slice.
- **C — Keep page-level namespaces.** Against: two slices on one page would edit the same file in parallel migrations, and a slice reused on two screens would read another page's namespace.

**Recommendation: A.**

**Blocks.** ARCH-07 (skill template), ARCH-08 (each slice PR), nothing earlier.

---

## OPEN-Q11 — Which UI libraries get an isolation rule?

**Context.** Besides the true vendors (env, API, auth), the frontend uses UI libraries: `@radix-ui/*` → `@base-ui/*` (12 files, all in `packages/ui`), `sonner` (2, in `packages/ui`), `recharts` (2 chart components on the dashboard), `next-themes` (root layout, two switchers in the shell, Storybook), `lucide-react` (17 files in three packages), `react-hook-form` (11).

**Options.**

- **A — Allow-lists, no wrappers.** `@base-ui/*` and `sonner` only in `@supertool/ui` (T-14); `recharts` only in `features/*/ui`; `next-themes` only in `app-shell` and `widgets/*/ui`; `react-hook-form` only in `ui` segments; `lucide-react` in any `ui` segment and `@supertool/ui`.
  - For: every library has a fence; no reshaping of working code.
- **B — Also wrap `recharts` in `@supertool/ui`** as chart primitives.
  - For: one importer of the chart library; charts become themeable design-system parts.
  - Against: a real redesign of two components, which breaks "no behaviour change"; better as its own card after the migration.
- **C — Fence only what T-14 names** (`@base-ui/*`). Against: the next chart or theme import lands anywhere.

**Recommendation: A**, with B recorded as a follow-up idea.

**Blocks.** ARCH-02 `02d` (rule 21).

---

## OPEN-Q12 — Which slice is the reference slice for ARCH-07?

**Context.** One slice is migrated first, reviewed by the human, and becomes the template the skill points at. The card suggests `change-password` or `transactions-export`.

**Options.**

- **A — `transactions-export`** (10 files): a client menu, a hook, a download helper, format types, one server action; composed by two screens; no slots, no entity UI.
  - For: has `ui`, `api` and `model`; small; exercises the action factory + binding + prop path end to end.
  - Against: its action returns a file, which is not the common `ActionState` case.
- **B — `transaction-delete`** (7 files): row actions, confirm, delete action, redirect.
  - For: the canonical `ActionState` + `revalidatePath` mutation; also shows a slot (it is rendered inside the list card).
  - Against: its host (`transactions-list`) is still legacy at that point, so the slot is demonstrated against legacy code.
- **C — `auth` (change-password entry only).** Against: `change-password` is not a slice of its own under OPEN-Q4, and it uses the client auth port rather than a server action, so it would template the rare case.

**Recommendation: A**, and migrate `transaction-delete` immediately after it as the second example, so the skill can cite one of each.

**Blocks.** ARCH-07 only.

---

## OPEN-Q13 — Where do port fakes live?

**Context.** `api` and adapter-free `ui` tests need typed fakes of `BackendApi`, `AuthGateway`, `ServerSession`, `ErrorReporter`. ARCH-05 lists `@supertool/port-fakes`.

**Options.**

- **A — A test-only tooling package `@supertool/port-fakes`**, depending on `core` and `vitest`, declared as a `devDependency` by layer packages.
  - For: one fake per port; `core` stays dependency-free.
  - Against: one more package.
- **B — Fakes next to the ports in `core`** (`backend-api.fake.ts`). Against: `core` would depend on `vitest`, breaking "`core` imports nothing".
- **C — Each test builds its own fake.** Against: 23 operations re-stubbed in dozens of tests; fakes drift from the port.

**Recommendation: A.**

**Blocks.** ARCH-05 `05e`, ARCH-07 test templates.

---

## OPEN-Q14 — A context read by one slice: declared in `ui` or in `model`?

**Context.** The Notion spec puts a single-slice context in the slice's `model`. The same spec forbids React in `model`. The two existing contexts (`BulkDeleteContext`, `SidebarContext`) are React-only UI state.

**Options.**

- **A — In a private directory of the slice's `ui`**, created with `createStrictContext`, never exported.
  - For: keeps `model` free of React without exception.
- **B — In `model`, with `createStrictContext` as the one React-adjacent import allowed there.**
  - For: follows the source spec literally.
  - Against: an exception in the `segment-imports` rule; `model` tests would need React.

**Recommendation: A.**

**Blocks.** ARCH-02 rules 11 and 26; `bulk-delete` and `app-frame` migrations.

---

## OPEN-Q15 — `AppError` fields

**Context.** The API's error body is `{ statusCode, code, message, details? }`. Today the frontend carries only `code` and `message` inside `ActionState`. pdfaid's `AppError` also has a `recovery` classification used to fall back between two document engines.

**Options.**

- **A — `code` (`ErrorCode | 'UNKNOWN'`), `message`, `statusCode?`, `details?`, `cause?`; no `recovery`.**
- **B — The same plus `recovery`** (`TERMINAL` / `RETRYABLE`) for future retry logic. Against: no consumer exists; a field with no reader rots.
- **C — `code` and `message` only.** Against: validation `details` (per-field errors) would have no way to reach a form later.

**Recommendation: A.**

**Blocks.** ARCH-04 `04b`, ARCH-05 `05c`.

---

## OPEN-Q16 — What may Storybook import?

**Context.** `apps/storybook` is a Vite app with 32 stories for `packages/ui` and two for the auth forms. It is a tooling app, outside the stack, but it imports stack packages.

**Options.**

- **A — `@supertool/ui`, the `ui` segment of `entities` / `features` / `widgets`, `lib`, `port-fakes`.** Stories for slices wrap them in `PortsProvider` with fakes.
- **B — `@supertool/ui` only.** The two auth-form stories are deleted. For: Storybook is a design-system catalogue. Against: loses the only visual harness for forms outside the running app.

**Recommendation: A.**

**Blocks.** ARCH-02 `02b` (map entry for `apps/storybook`), DEP-05 is unaffected.
