---
id: ARCH-05
title: Wave 2 — ports & adapters (env first, then backend-api, auth, cookies, kv, error-reporter)
workstream: WS3
status: todo
depends_on: [ARCH-04]
touches: [packages/adapters/, packages/shared/core/src/ports/, packages/app-shell/ (composition roots), packages/next-shared/, packages/widgets/ (auth client), apps/money-tracker/src/]
size: L
human_gate: false
---
## Goal
Every vendor SDK and global (`process.env`, cookies, storage) is reached only through a port, and the port is implemented by exactly one adapter package.

## Context
- ARCH-01 doc → ports and adapters
- `_sources/arch-2-approach.md` "Порти та адаптери"
- `_sources/arch-3-migration-plan.md` waves 4–14 (ordering: EnvConfig first because adapter factories take `envConfig`; ErrorReporter before the transport, because the transport takes `errorReporter`)
- pdfaid `docs/ai/knowledge/ports.md`, `packages/adapters/*`, `@docs-ui/port-fakes`

## Sub-tasks (one agent each; 05-env first, the rest in parallel)
- **05-env**: `EnvConfig` port + `@supertool/adapter-env`, the only `process.env` reader, parsed with zod. Remember turbo `globalEnv`.
- **05-error-reporter**: `ErrorReporter` port + adapter (console now).
- **05-backend-api**: the `BackendChannel` port, or per-domain gateways (decided in ARCH-01), + `@supertool/adapter-backend-api` (hey-api SDK and fetch client, server and client variants). `createServerApiClient` moves here. CLAUDE.md hard rule 2 is restated as "API only through the backend port".
- **05-auth**: `AuthGateway` port + `@supertool/adapter-auth` (better-auth client, from `packages/widgets`).
- **05-cookies / 05-kv**: only if ARCH-01's inventory found usage.
- **05-app-shell-bootstrap**:
  - Create `@supertool/app-shell` with the composition roots (`getServerPorts()`, `usePorts()`, route-handler and proxy variants).
  - app-shell is the only importer of adapters.
- **05-port-fakes**: `@supertool/port-fakes` for tests.

## Rules
- Each adapter is a package that depends only on `@supertool/core` and is depended on only by `@supertool/app-shell` (T-06).
- Each sub-task switches every consumer of that vendor to the port in the same PR, and removes the matching suppressions.
- Each port gets an entry in `docs/ai/knowledge/ports.md` (how to get it, what is no longer allowed directly), plus an `AGENTS.md` update (T-09).

## Acceptance criteria
- The ARCH-02 vendor-isolation rules have zero suppressions for this vendor.
- Gates, e2e and `check-fixtures` are green.
