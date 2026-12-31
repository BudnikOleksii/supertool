# A signed-in person opens the empty tool Health and Food from the list of tools

## What

The platform gets its second tool app, Health and Food, next to Money Tracker. It has its own address, the shared sign-in and the shared frame, and one page, "Diary", that is still empty. The list of tools shows both tools in both apps and leads from one to the other. This is the ground for all later stories of the food diary.

## Behaviour

1. When a signed-in person chooses "Health and Food" in the list of tools of Money Tracker, the page "Diary" of Health and Food opens in the same tab, without another sign-in. "Money Tracker" in the list of tools of Health and Food leads back in the same way, to the dashboard, or to the onboarding when it is not finished.
2. The other tool opens in the language of the page the person comes from.
3. The list of tools marks the tool that is open, and only that one, in the way it marks a tool today.
4. When a visitor without a session opens any page of Health and Food, its start address included, the sign-in page of Health and Food is shown in the language of the address. There is no landing page.
5. After a sign-in or a sign-up in Health and Food, the page "Diary" opens. After either of them in Money Tracker everything is as today.
6. A person who has not finished the onboarding of Money Tracker can use Health and Food: the diary opens, with the sidebar and the user menu with their name. Money Tracker still leads the same person to its onboarding.
7. After "Sign out" in one tool its sign-in page is shown, and the next page that is opened in the other tool shows the sign-in page as well.
8. The page "Diary" has the heading "Diary" and one sentence that says that nothing can be recorded yet. The sidebar shows "Diary" as its one page. The user menu offers the theme, the language and the sign-out, but not the settings, which do not exist here yet.
9. The document title of a page ends with "Health and Food", in Ukrainian with "Здоров'я та харчування". A page that fails shows the same message and button as in Money Tracker.
10. `pnpm dev` and `pnpm compose:up` start both tools, each at its own address.

## Acceptance criteria

1. Each behaviour has a test, except 10. The pull request says how 10 was checked, with the way from one tool to the other in the Docker runtime.
2. An e2e test signs in in Money Tracker, opens Health and Food from the list of tools, goes back, signs out, and finds the sign-in page in both tools.
3. An e2e test signs up in Health and Food and sees the diary, and then the onboarding in Money Tracker.
4. `pnpm test:e2e` starts both apps, in both port slots.
5. The addresses of the tools come from the configuration of the runtime, with defaults for the local start; no component contains an address.
6. Every text exists in English and in Ukrainian. A text that both tools show is either stored once, or a check fails when its two copies differ.
7. The existing tests of Money Tracker stay green, and its visual baselines change only where the list of tools is visible.
8. The directory of the new app has its own `AGENTS.md` and `CLAUDE.md`, and the root `AGENTS.md`, `README.md` and `docs/architecture/target-architecture.md` (§1, and §6 on `createToolNextConfig()`) describe two tools.
9. `docs/modernization/decisions.md` records that T-42 was looked at again for Health and Food and stays, by the owner, and how a tool knows the address of another.
10. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- The settings page in Health and Food: `02-shared-settings`.
- Anything that can be recorded: from `03-dishes-api` on.
- A landing page for Health and Food, a page to choose a tool, one theme for both tools: not planned. The browser keeps the theme per address, so each tool has its own choice.

## Notes

- Capabilities: `docs/specs/navigation/spec.md`, `docs/specs/auth/spec.md` and `docs/specs/onboarding/spec.md`. The navigation spec says today that only a user who finished the onboarding sees the sidebar, and the auth spec that a sign-up ends in the onboarding; both become rules of Money Tracker.
- There is one set of layer packages for all tools (T-42): no package for this tool alone. What differs per tool comes in from the app as data, as `tool.config.ts` does today.
- Money Tracker is built into the shared code in these places: `TOOL_LIST` with the path `/` (`packages/shared/config/src/tools-registry/tools.ts`), the locale-aware `Link` in `ToolNav.tsx`, the target after a sign-up (`SignUpFormSection.tsx` in `packages/surfaces`), the name that is hidden during the onboarding and the settings button (`packages/app-shell/src/frame/`), and the public start page of `create-proxy.ts`.
- The API accepts a sign-in only from the origins in `AUTH_TRUSTED_ORIGINS`; today that is one, in `docker/docker-compose.yml` and in the constants of the e2e suite.
- Cookies of `localhost` do not depend on the port, so one session should serve both addresses. This was read, not tried: check it in the running apps first.
- Port 3002 is free in all setups; the e2e runner moves its ports by 100 for the second slot (`scripts/ops/e2e-run.mjs`).
- `docker/web.Dockerfile` names Money Tracker in its build, and `API_URL` is compiled into the build.
- `.claude/settings.json` denies an agent the edit of `.env*` files. Do not work around it: name the lines that are missing in the `.env.example` files in the pull request, and the owner adds them and changes their local `.env`.
- Risky paths to avoid: no change in `apps/api/src/auth/`, `.github/` and `scripts/ops/changed-areas.mjs` should be necessary. `.claude/rules/next-navigation.md` names the path of Money Tracker; propose its change in the pull request instead of making it.
