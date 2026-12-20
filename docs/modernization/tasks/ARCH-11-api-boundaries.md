---
id: ARCH-11
title: API (NestJS) layer boundaries as lint rules
workstream: WS3
status: todo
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
