---
id: DEP-05
title: Storybook 11 + Vite 8
workstream: WS2
status: done
depends_on: [DEP-04]
touches: [apps/storybook/, pnpm-workspace.yaml]
size: S
human_gate: false
---
## Goal
Upgrade to Storybook 11 and Vite 8, and keep every story rendering.

## Scope
- Bump storybook and its addons 10 → 11, and vite 7 → 8.
- Run the official automigration (`storybook automigrate`) and review its diff. Never accept it blindly.
- Check that every story renders in both themes.
- Optional, with human approval: add `@storybook/addon-vitest` (or the current equivalent) for story smoke tests, since storybook has no tests today. If you do, record it as a follow-up card.

## Acceptance criteria
- `pnpm --filter storybook build` is green.
- Spot-checked stories render (atoms, molecules, shell) in both themes.

## Outcome (2026-12-21)
| Package | Was | Now | Published |
|---|---|---|---|
| storybook | 10.4.4 | 11.0.7 | 2026-12-16 |
| @storybook/react-vite | 10.4.4 | 11.0.7 | 2026-12-16 |
| @storybook/addon-a11y | 10.4.4 | 11.0.7 | 2026-12-16 |
| @storybook/addon-docs | 10.4.4 | 11.0.7 | 2026-12-16 |
| @storybook/addon-themes | 10.4.4 | 11.0.7 | 2026-12-16 |
| vite | 7.3.5 | 8.4.4 | 2026-12-15 |

`@fontsource/poppins` 5.2.7 → 5.3.1 came in from main (#92) while this card was open; the visual check ran on 5.2.7 first and the build was re-run on 5.3.1.

Each is the newest stable on the registry and at least three days old. `apps/storybook/package.json` is the only manifest that pins any of them; there is no `@vitejs/*` package in the repo.

- **`vitest>vite` override removed** from `pnpm-workspace.yaml` (the note in DEP-01 hands this to DEP-05). The workspace's only vite is now 8.4.4, so pnpm fills vitest's `vite` peer with it. The lockfile resolves every `vite` to 8.4.4 with or without the override.
- **`storybook automigrate`** found one migration, `wrap-getAbsolutePath`. It wraps every addon and the framework name in `main.ts` with a `getAbsolutePath()` helper typed `any`, with a comment block. **Reverted:** the helper is for setups where the config directory cannot resolve the addons (hoisted installs, Yarn PnP). Here they are direct dependencies of `apps/storybook`, the build resolves them by name, and the helper breaks the no-comments rule. The automigrate health check reports "Your Storybook project looks good" without it.
- **`.storybook/storybook.lock` committed.** Storybook 11 writes this file on the first CLI run and its header says to commit it. It holds the first-seen version and date and a checksum, nothing else, and later runs leave it unchanged.
- **`dev` script: `--no-open` dropped.** Storybook 11 no longer opens a browser by default; the flag is removed and only prints a warning.
- **`build.commonjsOptions` dropped from `viteFinal`.** Vite 8 bundles with Rolldown and the option is a no-op. `optimizeDeps.include: ['@supertool/shared']` stays.
- No story and no `preview.ts` change. Checked against the 10 → 11 migration guide: none of the removed APIs is used (`argTypes.defaultValue`, `globalTypes` `defaultValue`, `componentSubtitle`, `viewport.defaultViewport`, `storySort`, the a11y anomaly vision simulations, `.story` annotations). Node 26, TypeScript 7.1 and React 19 meet the new minimums (Node 22.12, TypeScript 5.9, React 18). Autodocs prop tables still render with the server docgen that is now the default.
- Vite 7 → 8: nothing else in the config is affected (no `rollupOptions`, no `esbuild` options, no custom plugins).
- Visual check on the static build (`storybook build`, served on :6106, playwright-cli). All 92 stories were loaded in both themes (184 loads): every one reached Storybook's rendered state with the right `data-theme` and no error display. Screenshots reviewed in light and dark: Button, Badge, Typography, Dialog (open), Select (open), Table and the SignInForm widget, plus the manager UI with the Button docs page. Poppins is applied and the theme tokens switch.
- There are no shell stories: `apps/storybook` covers `@supertool/ui` (Primitives) and `@supertool/widgets` only. The shell part of the acceptance criterion was checked on the widgets instead.

## Follow-ups
- **`@storybook/addon-vitest` (story smoke tests and the a11y gate, DEBT-06 item 12)** was not added: it is a new dependency and needs the owner's approval. Storybook 11 also removed the test runner, so the addon is the only upstream route. Closed by DEBT-09.
- **`"use client"` warnings in the build log.** Rolldown prints 40 `MODULE_LEVEL_DIRECTIVE` warnings for Radix, lucide-react and other packages. They are harmless in a client-only bundle; a `build.rolldownOptions.onwarn` filter in `viteFinal` would silence them.
- **DEP-07 follow-up still open:** declare `vite` in the catalog for the packages that run vitest. Not needed for correctness now that the workspace has one vite; without it a Dependabot bump of the Storybook `vite` pin also moves the test bundler.
- **sass peer range.** vite 8.4.4 still declares `sass ^1.70.0`, so the unmet-peer note from DEP-04 stays.
