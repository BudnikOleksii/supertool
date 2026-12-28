---
id: ARCH-11
title: API (NestJS) layer boundaries as lint rules
workstream: WS3
status: done
depends_on: [ARCH-02]
touches: [packages/lint-config/rules/api-boundaries/, packages/lint-config/fixtures/api-*/, apps/api/.oxlintrc.json]
size: S
human_gate: false
---
## Goal
Turn the API's prose-only rules (D7 layering, DI conventions) into machine checks. Decision T-24: lint only, no hexagonal refactor of the API.

## Scope
New rules in the contour, each with bad and good fixtures. Rule IDs and fixture names are rows 30–34 of `docs/architecture/target-architecture.md` §14:

- **`api-boundaries/layer-direction`.** Controllers may import services and DTOs, never repositories or the db. Services may import repositories, never controllers. Repositories are the only place that imports `drizzle-orm` and the `database/` client.
- **`api-boundaries/module-isolation`.** `modules/<a>` must not import the internals of `modules/<b>`, only its exported service, through Nest DI.
- **`api-boundaries/explicit-inject`.** Every constructor parameter of an `@Injectable` or `@Controller` has `@Inject(X)`, and no injectable is imported with `import type`. See `.claude/rules/nestjs-apis.md` and memory `nest-di-explicit-inject`.
- **`api-boundaries/money-string`, if feasible.** DTO amount fields are typed `string`, never `number`. If an AST check is unreliable, write a unit test over the DTO metadata instead.
- **`api-boundaries/shared-imports`** (T-44). `apps/api` imports no `@supertool/*` package except `@supertool/core` and `@supertool/config`. Until ARCH-04 lands, `@supertool/shared` is on the allow-list as a legacy entry with a descending limit.

## Acceptance criteria
- The fixtures prove every rule.
- `apps/api` has zero violations, or the existing ones are measured as descending limits with follow-up cards.
- `apps/api/AGENTS.md` links the rules (T-09).

## Outcome (2026-12-21)

Five lint rules in the namespace `api-boundaries` (`packages/lint-config/rules/api-boundaries/`, plugin `plugins/api-boundaries.mjs`), each with bad and good fixtures under `packages/lint-config/fixtures/api-boundaries/` and unit tests next to the rule. Rows 30–34 of §14 now describe the exact scope and list the fixtures; `apps/api/AGENTS.md` links the rules (T-09). Built on the contour of ARCH-02a only; it does not depend on 02b, 02c or 02d.

### Scope as built
- **`layer-direction`.** Applies to `apps/api` outside tests (`*.spec.ts`, `test/`): the integration specs read the database with Drizzle on purpose. The `src/database/` ban covers the layered code (`src/modules/`, `src/shared/`); the composition root (`src/app/app.module.ts` → `DatabaseModule`, `src/main.ts` → `prepare-database`, `src/seed.ts` → `run-seed`) wires the database and is not a layer. `src/database/schemas/enums` is allowed everywhere, because `apps/api/AGENTS.md` makes the `pgEnum` the one source of enum values for DTOs. The `drizzle-orm` ban covers every non-test file of `apps/api`. Type-only imports count.
- **`module-isolation`.** A module's public files are the `*.module.ts` and `*.service.ts` files directly in `modules/<b>/`. Whether the service is in the module's `exports` is not checked: that needs the other file, and Nest already fails at boot. Tests are included.
- **`explicit-inject`.** `@Injectable` and `@Controller` classes. The `import type` half reports a constructor parameter typed by a type-only name (declaration or inline `type` specifier) unless `@Inject` gets a different identifier, which is the sanctioned `@Inject(DRIZZLE) db: Database` shape. Other DI classes (`@Catch`, `@Module`) are not covered; the card names only these two.
- **`money-string`: an AST rule, not a metadata test.** Every DTO property here has an explicit TypeScript type and explicit decorators (no Swagger CLI plugin), so a number is visible in the syntax: the TS type (also in a union or array), `@IsNumber()` / `@IsInt()`, or `type: 'number' | 'integer' | Number` in `@ApiProperty`. What is unreliable is the name: a money word without a count word is money. `PaginationMetaDto.total` is a count named like money; it is listed in the rule's `countPropertyList` in `configs/architecture.json` with its reason. A metadata test would have needed the same name heuristic and the same list, and would have had no fixtures in the contour.
- **`shared-imports`.** Every file of `apps/api`, tests included. `@supertool/shared` is reported with its own message as the legacy entry (T-44) and held by the limit below.

### Limits added (`packages/lint-config/architecture-limits.json`, by hand, T-62)

| Package | Rule | Limit | What it holds |
| --- | --- | --- | --- |
| `apps/api` | `api-boundaries/shared-imports` | 92 | every `@supertool/shared` import (constants, `utils/full-name`, `types/object-values-union`, and the generated client in `health.client.spec.ts`) |
| `apps/api` | `api-boundaries/layer-direction` | 8 | `transactions-import.service.ts`: 6 imports of the pure helpers in `src/database/seeds/`; `transaction-categories.service.ts`: the `DatabaseExecutor` type; `src/auth/auth.ts`: `drizzle-orm/node-postgres` |
| `apps/api` | `api-boundaries/module-isolation` | 2 | `analytics.service.ts` and its spec import `users/users.repository` |

`explicit-inject` and `money-string` have no violations.

## Follow-ups
- **`@supertool/shared` (92).** Falls with ARCH-04: when the constants move to `@supertool/core` / `@supertool/config`, each moved import lowers the limit (`pnpm lint:arch:lower-limits`).
- **Seed helpers (6).** `build-import-key`, `convert-amount`, `derive-category-hierarchy`, `find-near-duplicate-categories`, `parse-seed-date` and `seed.types` are pure code used by the import service and the seed. Moving them out of `src/database/` (for example to `src/modules/transactions/import/`) clears these six without touching the database.
- **`DatabaseExecutor` in `TransactionCategoriesService` (1).** The service passes a transaction executor between repositories. A repository method that owns the transaction, or a unit-of-work helper in `src/database/`, clears it.
- **`analytics.service.ts` → `UsersRepository` (2).** Inject `UsersService` (exported by `UsersModule`) instead, or move the read into the analytics repository.
- **`src/auth/auth.ts` → `drizzle-orm/node-postgres` (1). Owner question.** better-auth's Drizzle adapter needs its own client. Either move the client construction into `src/database/` (the limit falls to zero), or sanction `src/auth/` as infrastructure in §14; until then the limit holds it.
- **Weakness of the name heuristic.** A money field whose name has no money word (`value`, `delta`) is not seen. Review still owns hard rule 1.

**Cleared by ARCH-10 (2026-12-26).** The follow-ups for the seed helpers, `DatabaseExecutor`, `UsersRepository` and `src/auth/auth.ts` are done and every limit is zero. For `auth.ts` the first of the two options was taken: `createDatabase(pool)` in `src/database/` builds the client.
