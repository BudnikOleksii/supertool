# Tasks

Story: #461

## Proof of each behaviour

| Behaviour | Proof |
|---|---|
| B1 | `apps/e2e/src/specs/tools.spec.ts`; `ToolNav.test.tsx` of `app-frame` |
| B2 | `apps/e2e/src/specs/tools.spec.ts`, `ToolNav.test.tsx` |
| B3 | `ToolNav.test.tsx`, `AppSidebar.test.tsx`, `AppFrame.test.tsx`, `tools.spec.ts` |
| B4 | `create-proxy.test.ts`, `load-diary-page.test.ts`, `tools.spec.ts` |
| B5 | `tools.spec.ts`, `SignUpScreen.test.tsx` |
| B6 | `AppFrame.test.tsx`, `load-diary-page.test.ts`, `tools.spec.ts` |
| B7 | `tools.spec.ts` |
| B8 | `DiaryScreen.test.tsx`, `AppShellSection.test.tsx`, `tools.spec.ts` |
| B9 | `page-titles.test.ts` and `error.test.tsx` of `apps/health-and-food`, `tools.spec.ts` |
| B10 | by hand, in the pull request |

## Implementation

- [x] 1. `EnvConfig` with the address of every tool, the frame with a list of links and the open tool marked.
- [x] 2. What differs between tools as data: `ToolConfig`, `createProxy({ publicPathList })`, `successPath` of the sign-up.
- [x] 3. The app `apps/health-and-food` with the diary, its messages in both languages and the check of shared texts.
- [x] 4. Docker, `pnpm dev` and both port slots of the e2e runner start both tools.
- [x] 5. e2e specs, visual baselines, living docs.
