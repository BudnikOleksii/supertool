# WS2 — Dependencies to current

Baseline: see `context/current-state.md` → Dependencies. Re-run `pnpm outdated -r` at the start of each task, because versions move.

## Strategy

1. **DEP-01 first.** It brings the toolchain to Node 26 LTS, the current pnpm and turbo, and moves every dependency shared by two or more manifests into a **pnpm catalog** (`catalog:` in `pnpm-workspace.yaml`, still exact versions). After this, most bumps touch one line, and parallel upgrade PRs conflict only in `pnpm-lock.yaml`.
2. **One PR per stack slice** (DEP-02 to DEP-07). Each PR:
   - reads the upstream migration guide / changelog for every major and lists the breaking changes that apply to us in the PR description;
   - upgrades, fixes code, and runs all gates with `--force`;
   - for frontend changes, does visual QA (both themes) and runs the ARCH-03 e2e suite.
3. **Lockfile conflicts.** Merge the PRs one at a time. Before merging, rebase on `main`, run `pnpm install` to regenerate the lockfile, and re-run the gates.
4. **Keep it current** (DEP-08): Renovate or Dependabot with grouped PRs, `rangeStrategy: pin`, and a minimum release age that matches `minimumReleaseAge` in `pnpm-workspace.yaml`.

## Order and parallelism

```
DEP-01 ──┬─> DEP-02 (lint/format) ──> unblocks ARCH-02
         ├─> DEP-03 (TS 7 spike → upgrade)
         ├─> ARCH-03 (e2e) ─> DEP-04 (frontend) ─┬─> DEP-05 (storybook)
         │                                       └─> DEP-09 (Radix → Base UI) ─> unblocks ARCH-04
         ├─> DEP-06 (backend)
         ├─> DEP-07 (tests)
         └─> DEP-08 (automation)
```

| Task | Conflict surface besides the lockfile |
|---|---|
| DEP-02 | `.oxfmtrc.json`, `.oxlintrc.json`, `packages/lint-config`, `packages/stylelint-config`, **every formatted file** (oxfmt reformat) → run it alone or first |
| DEP-03 | `packages/typescript-config`, every `tsconfig*.json`, type errors anywhere |
| DEP-04 | `apps/money-tracker`, `packages/{ui,shell,widgets,next-shared}` |
| DEP-05 | `apps/storybook` |
| DEP-06 | `apps/api` |
| DEP-07 | `vitest.config.*`, test setup files |
| DEP-09 | `packages/ui/src/components/{atoms,molecules}/*` (12 components), `packages/ui/package.json`, root layout (portal/isolation setup) |

Run DEP-02's reformat commit by itself (no other changes in that PR), so the other upgrades rebase onto a clean, formatted tree.

## Radix UI → Base UI (DEP-09)

Radix is confined to `packages/ui`. The 12 `@radix-ui/react-*` packages (accordion, alert-dialog, aspect-ratio, avatar, checkbox, dialog, dropdown-menu, popover, radio-group, select, separator, slot) are imported by 12 components: AspectRatio, Avatar, Checkbox, RadioGroup, Select, Separator, Accordion, AlertDialog, Breadcrumb, Combobox, Dialog and DropdownMenu. The component APIs that apps use must stay unchanged, so consumers do not change.

- DEP-04 does **not** bump Radix; it is going away.
- Order: DEP-09a (setup + simple components) → DEP-09b (form controls) ∥ DEP-09c (overlays and menus) → DEP-09d (remove Radix, add the isolation lint rule).

## Risks

- **oxfmt 0.x** can change formatting rules between minors. That means a large diff; keep it in a separate commit.
- **TypeScript 7** (native `tsgo`): check support for `emitDecoratorMetadata` / `experimentalDecorators`, which NestJS DI needs. SWC under Vitest is unaffected. The answer goes into O-09.
- **sass 2**: `@import` and global built-ins are removed. The SCSS token system needs a pass.
- **@hookform/resolvers 7** and **zod 4.6**: resolver API changes affect every form.
- **NestJS 12**: platform-express / Express 5 changes and DI changes. Integration tests (Testcontainers) are the safety net. The `57P01` teardown flake is fixed (#184), so a red run is a real failure: do not re-run it away.
- **Base UI ≠ Radix 1:1.**
  - `asChild` becomes the `render` prop / `useRender`.
  - Data attributes and CSS state selectors differ (`data-state=open` vs `data-open` etc.), so SCSS selectors change.
  - Portals need a root with `isolation: isolate`.
  - There is no AspectRatio primitive; use CSS `aspect-ratio`.
  - Keyboard and focus behaviour differ subtly, so the a11y tests and the e2e suite must stay green.
- **Turbo strict env**: any new env var needs `globalEnv` + CI placeholders (memory `turbo-globalenv-new-vars`).

## Definition of done (workstream)

- `pnpm outdated -r` shows nothing behind except documented exceptions (each with a reason and a card).
- All CI jobs are green. `docker compose up --build` works. The e2e suite (ARCH-03) is green.
- An update bot is configured and has opened its first grouped PR.
