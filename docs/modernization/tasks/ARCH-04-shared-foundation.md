---
id: ARCH-04
title: Wave 1 — shared/{ui,core,config,lib} packages
workstream: WS3
status: done
depends_on: [ARCH-02, DEP-09]
touches: [packages/shared/, packages/ui/, packages/next-shared/, apps/api/ (imports only), "apps/**/package.json", "**/tsconfig*.json", packages/lint-config/ (package map)]
size: M
human_gate: false
---
## Goal
Create the bottom layer of the target architecture and move the existing shared code into it.

## Context
- `docs/architecture/target-architecture.md` §1, §2 (edges of `ui`, `lib`, `config`, `core`), §9 (`AppError`), §10 (`createStrictContext`); `docs/architecture/inventory.md` for the per-file mapping of `packages/shared`, `packages/ui`, `packages/next-shared`.
- Decisions: T-44 (dual packages + API import fence), T-45 (`i18n-navigation` in `lib`), T-53, T-54.
- `_sources/arch-2-approach.md` "Нижній шар: shared" and "Межа презентації: сегмент shared/ui"
- pdfaid `packages/shared/{core,lib,config}` (read through `gh api`)

## Sub-tasks (sequential: each rewrites many imports)
- **04-spike (first, short).** Prove the T-44 `exports` mapping on one module: the import shape `@supertool/core/src/<path>` resolves to source types and to built JavaScript for Next.js (bundler resolution), Vitest and NestJS (NodeNext). Record the working `package.json` shape in the card before 04b starts. If it cannot work, stop and ask the human.
- **04a — `packages/shared/ui`.** `git mv packages/ui packages/shared/ui`. The package name stays `@supertool/ui`, which keeps every import working.
  - **Done, see "Outcome — 04a".** The `exports` spike has not run yet; it only gates 04b (`@supertool/lib` and `@supertool/ui` are source packages, not dual ones).
- **04b — `packages/shared/core`** (`@supertool/core`). No React, no vendor code, no dependencies.
  - `app-error/`: `AppError`, `convertToAppError`, `ErrorCode`, `http-status-code` (T-54).
  - `primitives/`: money-as-string helpers (`format-amount`, `normalize-amount`, the currency option list), `YYYY-MM-DD` date helpers, `full-name`, `with-cache`, `object-values-union`, search-param normalization.
  - `ports/`: created empty; ARCH-05 fills it.
  - `api-contract/` is **not** created here: the generated types move in ARCH-05 `05c`, together with the generator split.
- **04c — `packages/shared/config`** (`@supertool/config`): routes, locales, the i18n namespace registry, the tools registry, the limits shared with the API (pagination, validation, transaction-*, analytics, currency). Switch every `apps/api` import of `@supertool/shared/{constants,types,utils}/*` to `@supertool/config` / `@supertool/core`.
- **04d — `packages/shared/lib`** (`@supertool/lib`): `strict-context/` (`createStrictContext`), `ports-context/` (declaration only), `action-state/` (from next-shared, plus `toActionState`), `i18n-navigation/` (routing + navigation wrapper from next-shared, T-45), `debounce/`.
- **Contour.**
  - Add the new packages to the `package-boundaries` map in the same PR.
  - Shrink the suppressions where possible.
- **Agent docs.** Add nested `AGENTS.md` + `CLAUDE.md` for every new package (T-09).
- **Commit order:** `git mv` first, then switch consumers, then reshape. No behaviour change.

## Acceptance criteria
- All gates, the e2e suite and `check-fixtures` are green.
- After this card `packages/shared` (legacy) holds only `src/generated` and the generator config, recorded in a debt table and owned by ARCH-05 `05c`; `packages/next-shared` holds only the API client factory and the i18n utilities, owned by ARCH-05 `05c` and ARCH-09 `09c`.
- `apps/api` imports no `@supertool/shared/{constants,types,utils}` path.
- The suppression counts did not grow.
- 04a renames every banned directory of `packages/ui/src` (`components/**` and any `hooks/`, `types/`, `utils/`, `helpers/`, `constants/`) during the move, so `slice-boundaries/slice-segments` passes for `packages/shared/ui` with no limit (T-72).
- 04a removes the re-export-only `molecules/toaster/toast.ts` during the move, so `slice-boundaries/no-barrel-files` passes for `packages/shared/ui` and the `packages/ui` limit disappears (T-72). A limit does not move with a package.
- 04a switches the two direct `createContext` calls of `packages/ui` (`AlertDialog.tsx` `CancelRefContext`, `DropdownMenu.tsx` `ClosedByOutsidePressContext`) to `createStrictContext` during the move, so `strict-context/no-direct-create-context` passes for `packages/shared/ui` with no limit. 04a creates `packages/shared/lib` with `strict-context/` (`createStrictContext` and its tests) before it moves the two contexts; 04d then adds the rest of `@supertool/lib` (owner, 2026-12-21: the factory moves forward, the order of 04a and 04d stays).

## Follow-ups (found by ARCH-01; handle inside the sub-task named)
- `packages/shared/src/utils/noop.ts` has no importer: delete it in 04b instead of moving it. **Done** (it had three, see "Outcome — 04b").
- `apps/money-tracker/src/constants/currency-option-list.ts` and `apps/money-tracker/src/app/[locale]/transactions/constants/currency-option-list.ts` are identical: keep one copy in `core/primitives/money` (04b) and drop its `@supertool/ui` type import. **Changed:** one copy since 04b; it goes to `config` in 04c (T-110).

## Outcome — 04-spike (2026-12-22)

**The T-44 mapping works.** Tried on `http-status-code` (a value, a type and a relative import) in a temporary `packages/shared/core`; the code was thrown away, 04b creates the package. `config` (04c) takes the same shape.

```json
"exports": {
  "./src/*": {
    "types": "./src/*.ts",
    "default": "./dist/*.js"
  }
}
```

- The package has no `"type"` field and is built with `tsc -p tsconfig.build.json` (`base.json`: NodeNext, so CommonJS with extensionless relative imports), like the legacy `@supertool/shared`.
- `types` names the source, so a type-check needs no build of the package, and the `.d.ts` files in `dist` have no reader. Everything that runs code needs `dist` (turbo: `^build`).

| Consumer | Checked | Result |
|---|---|---|
| NestJS (`apps/api`, NodeNext, TS 6) | `tsc --traceResolution`, `nest build`, Node `require` and `import` | types from `src/*.ts`, JavaScript from `dist/*.js`; the source is not emitted into `apps/api/dist` and does not break its `rootDir` |
| Vitest | one API unit spec, one API integration spec, the `transaction-import` tests of `apps/money-tracker` | pass |
| Next.js (Turbopack, bundler resolution, TS 7) | `tsc`, `next build` with the module in server code and in a client component | pass; no `transpilePackages` entry |
| API image | `docker/api.Dockerfile` with one more `COPY` | the compiled filter loads the module in the container |

What a dual package needs besides `package.json`:

- `docker/api.Dockerfile` copies its `dist` into the runtime image, next to `packages/shared/dist`.
- **Storybook does not work without help.** Vite serves a linked workspace package to the browser as it is, and CommonJS has no named exports there (`does not provide an export named …`). A glob in `optimizeDeps.include` does not help, an entry per module does. Chosen: a `resolve.alias` in `apps/storybook/.storybook/main.ts` that maps `@supertool/core/src/` to the source (04c adds `config`), so no list has to be kept.
- TypeScript 6 and 7 emit the same JavaScript for it, so the package itself is on `catalog:` (TS 7). `apps/api` compiles the source with TS 6, so the source has to be valid for both.

## Outcome — 04d (2026-12-22)

- `@supertool/lib` has `i18n-navigation/` (`routing`, `navigation`, `NavigationLink`, from `packages/next-shared`), `action-state/` (`ActionState` from `packages/next-shared`, plus `toActionState`) and `debounce/` (`useDebouncedCallback`, from `apps/money-tracker`). `packages/shell` does not depend on `next-shared` any more.
- `toActionState` has no caller yet: today's server actions read the `{ data, error }` tuples of the generated client. The slices of ARCH-07 and ARCH-08 call it once ports throw `AppError`.
- `ports-context/` is not there. It declares a context for `ClientPorts`, a type that ARCH-05 `05a` creates; `05a` or `05d` adds the declaration with it.
- Limits: `apps/money-tracker` `layer-direction` 187 → 129, `packages/next-shared` `allowed-modules` 4 → 2. Total over 04b, 04c and 04d: 688 → 387.
- 04b, 04c and 04d went into one PR (owner, 2026-12-22): one merge between two stories instead of three.

### What is left in the legacy packages

| Package | Left | Goes away in |
|---|---|---|
| `packages/shared` | `src/generated/**`, `openapi-ts.config.ts` | ARCH-05 `05c` |
| `packages/next-shared` | `src/client/**` (the server client factory; the browser one is dead code) | ARCH-05 `05c` |
| `packages/next-shared` | `src/i18n/utils/{get-translation-message-fallback,on-translate-error}.ts` | ARCH-05 `05b` (done: they are in `packages/app-shell/src/i18n/`) |

### Follow-ups
- `.claude/rules/{typescript,javascript,i18n,next-navigation}.md` name the old paths. `.claude/**` is a risky path, so a separate PR updates them. **Done** in PR #154 (`TOOLS-ARCH-04/rules-paths-after-shared-split`): the rules name `@supertool/core`, `@supertool/config` and `@supertool/lib` paths.

## Outcome — 04c (2026-12-22)

- `packages/shared/config` (`@supertool/config`) exists with the segments of the inventory: `api-limits/`, `i18n/`, `routes/`, `tools-registry/`. It is a dual package like `core` (T-110). The modules came with `git mv` from `packages/shared/src/constants` and `apps/money-tracker/src/constants/{routes,currency-option-list}.ts`.
- `apps/api` imports no constant, type or helper from `@supertool/shared`. One spec (`health.client.spec.ts`) uses the generated client, so the legacy package is a `devDependency` there and the API image no longer copies its `dist`.
- `packages/shared` (legacy) holds only `src/generated` and the generator config. Its tests, `tsconfig.build.json` and its dependency on `core` are gone; `LocalizationMessages` (one consumer) is a local type of the messages loader. `packages/shell` and `packages/widgets` do not depend on it any more.
- `CURRENCY_OPTION_LIST` has its own option type instead of `ComboboxOption` of `@supertool/ui`.
- Storybook reads `core` and `config` through aliases; the `optimizeDeps.include` list is gone.
- The parity check, `changed-areas.mjs` and `scripts/ops/turbo.json` follow `locales.ts` to its new path.
- Limits: `apps/api` `shared-imports` 49 → 0, `apps/money-tracker` `layer-direction` 309 → 187, `packages/widgets` `layer-direction` 4 → 0 and `declared-dependencies` 1 → 0, `packages/shared` `test-file-suffix` 1 → 0.
- `transaction-validation.ts` is split (T-111): `CALENDAR_DATE_PATTERN` and the calendar-date functions are in `@supertool/core/src/primitives/date/calendar-date`, because `config` holds no logic; `POSITIVE_AMOUNT_PATTERN` stays in `config/src/api-limits/transaction-validation`.

## Outcome — 04b (2026-12-22)

- `packages/shared/core` (`@supertool/core`) exists: `app-error/` (`AppError`, `convertToAppError`, `UNKNOWN_ERROR_CODE`, `error-codes`, `http-status-code`) and `primitives/{money,date,full-name,search-params,with-cache,utility-types}`. The modules came with `git mv` from `packages/shared/src` and `apps/money-tracker`; every consumer imports the new path, `apps/api` included.
- `UNKNOWN_ERROR_CODE` moved from `packages/next-shared/src/types/action-state.ts` to `app-error/app-error.ts` (T-54); `ActionState` uses `AppErrorCode`. `AppError` and `convertToAppError` have no caller until ARCH-05.
- `ports/` is not there: git keeps no empty directory. ARCH-05 creates it with its first port.
- `CURRENCY_OPTION_LIST`: the duplicate is deleted, the one copy stays in `apps/money-tracker/src/constants/` and goes to `config` in 04c, not to `core` (T-110).
- `noop.ts` had three importers after all (tests of `packages/shell`). They use `vi.fn()` now and the file is deleted.
- Four constants files that still sit in the legacy package take `ObjectValuesUnion` from `@supertool/core` (type only) until 04c moves them.
- Limits: `apps/api` `shared-imports` 62 → 49, `apps/money-tracker` `layer-direction` 358 → 309, `packages/widgets` `layer-direction` 5 → 4, `packages/shared` `test-file-suffix` 2 → 1.

## Outcome — 04a (2026-12-22)

### What moved
- `packages/ui` → `packages/shared/ui` with `git mv`; the package name stays `@supertool/ui`. `pnpm-workspace.yaml` lists `packages/shared/*`.
- Layout (T-90): `src/components/{atoms,molecules}/<component>/` became `src/<component>/`; the combobox hooks (`hooks/`) and the accordion helper (`utils/`) sit next to their component. `src/lib/` and `src/styles/` are unchanged. Every consumer import moved from `@supertool/ui/src/components/{atoms,molecules}/<component>/<File>` to `@supertool/ui/src/<component>/<File>` (money-tracker, shell, widgets, storybook).
- `toaster/toast.ts` (re-export only) is deleted; `Toaster.tsx` exports `toast`.
- `TimePicker` is typed `FC<TimePickerProps>` (its `code-conventions/component-fc-type` limit could not move with the package).

### `@supertool/lib`
- `packages/shared/lib` exists with `src/strict-context/create-strict-context.ts` (`createStrictContext<TValue>(name)` → `[Context, useHook]`; the hook throws `"<name> is read outside its provider…"`) and its tests. It is a source package like `@supertool/ui` (no build); `apps/money-tracker` lists it in `transpilePackages`. 04d adds the rest.
- `AlertDialog` (`AlertDialogCancelRefContext`) and `DropdownMenu` (`DropdownMenuClosedByOutsidePressContext`) create their contexts with it. Reading one outside its provider now throws instead of reading `null`; both readers sit inside the base-ui root that provides the value, so no screen changes (tests cover the throw).

### Nesting inside the legacy `packages/shared` (T-91)
- Turborepo does not support nested packages; `packages/shared/turbo.json` and `packages/shared/.oxlintrc.json` exclude `ui/**` and `lib/**` from the legacy package until 05c empties it. 04b and 04c add `core/**` and `config/**` to both lists.

### Contour
- Limits removed with `packages/ui`: `code-conventions/component-fc-type` 1, `slice-boundaries/no-barrel-files` 1, `strict-context/no-direct-create-context` 2. `packages/shared/ui` and `packages/shared/lib` have no limit. Total 692 → 688.
- The legacy `packages/ui` location is gone from `layer-path.mjs` and `frontend-location.mjs`; the fixture `slice-segments/good/legacy-ui-components-dir` is deleted, the fixtures `ui-vendors/good/ui-imports-base-ui` and `allowed-modules/bad/ui-kit-imports-next-link` moved under `packages/shared/ui`.
- The package map already typed `@supertool/ui` and `@supertool/lib`; no edge changed.

### Follow-ups
- `.claude/rules/{react,styles,storybook}.md` still name `packages/ui` paths (`packages/ui/src/lib/utils.ts`, the `packages/ui/src/components/**` scope of `storybook.md`), and `react.md` still recommends `hooks/` and `components/` directories inside a component. They were out of scope for this PR (`.claude/**` was frozen); the next PR that may touch `.claude/` updates them. **Done** in the follow-up PR `TOOLS-ARCH-04/rules-paths-after-ui-move`: the rules (and the `packages/ui` mentions in `.claude/rules/i18n.md`, `.claude/agents/afk-reviewer.md` and the `afk-code-reviewer` skill) name `packages/shared/ui`, `storybook.md` is scoped to `packages/shared/ui/src/**`, and `react.md` shows the flat T-90 layout.
- `scripts/ops/changed-areas.mjs` maps `packages/shared/**` to the CI job `client-drift`, so a `packages/shared/ui` change now also runs that job. Narrow it to `packages/shared/{src,openapi-ts.config.ts,package.json,tsconfig*.json}` or drop it with 05c.
- `.github/pull_request_template.md` names `packages/ui` in the visual-QA heading (`.github/**` was frozen). Owner: ARCH-04 `04b` changes it to `packages/shared/ui` in its PR; if `.github/**` is still frozen then, the next ARCH-04 sub-task takes it, and `04d` at the latest, since it closes the card. **Done** in the same follow-up PR.
- `DEBT-06` (todo) still lists its items under `packages/ui/src/components/`; read them as `packages/shared/ui/src/<component>/` (T-90). **Done**: the same follow-up PR renamed its paths.
