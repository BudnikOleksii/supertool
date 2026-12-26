# Tasks

Story: #328

No behaviour change

Read `design.md` first. Files that change:

- `apps/storybook/vitest.config.mts`, `apps/storybook/vitest.config.test.mts` (new), `apps/storybook/src/stories/UnderlineLink.stories.tsx`
- `packages/shared/ui/src/underline-link/UnderlineLink.module.scss`
- `apps/storybook/AGENTS.md`, `docs/modernization/tasks/DEBT-06-design-system-a11y.md`, and this folder
- `docs/ai/knowledge/testing.md` and `docs/architecture/target-architecture.md`: "in both themes" in the row of the stories

No token, no other story, no rule and no exception of the check changes, and `ci.yml` stays as it is.

## Proof of each behaviour

| Behaviour | Proof | Steps |
| --- | --- | --- |
| B1 | `apps/storybook/vitest.config.test.mts` for the projects; `UnderlineLink.stories.tsx`, story `AsButton`, for the theme on the page | 1.1, 2.1 |
| B2 | `apps/storybook/vitest.config.test.mts`: the theme is in the name of each project; the probe run of 3.1 shows the report | 1.1, 3.1 |
| B3 | `UnderlineLink.stories.tsx`, story `AsButton`; the CI job `storybook` for all the others | 2.1, 2.2, 3.2 |

## 1. Both themes (B1, B2)

- [x] 1.1 `vitest.config.test.mts`, before the config changes. It imports the config with `@storybook/addon-vitest/vitest-plugin` mocked, so that `storybookTest` returns its options as the plugin; read them from `plugins` of each project, because the calls of the mock are cleared before the test starts. Leave the project `config` out. It expects:
  - for each theme, one project that excludes the tag `reduced-motion` and one that includes it, with `initialGlobals.theme` set to that theme;
  - the name of each project, and the name of its browser instance, to contain its theme and not the other one.
- [x] 1.2 `vitest.config.mts`: the four projects of `design.md` 1 and the Node project `config`, which includes only `vitest.config.test.mts`. The reduced motion setting of the browser stays on the two `reduced-motion` projects only.

## 2. The violation in the dark theme (B3)

- [x] 2.1 `play` in the existing story `AsButton`, before the style: `data-theme` of the document equals `globals.theme` (`light` when it is not set, as in `preview.ts`), and the computed background of the button is transparent (`rgba(0, 0, 0, 0)`). The background fails in both themes without the fix. Keep the failure for the PR body.
- [x] 2.2 `UnderlineLink.module.scss`: `background: none`.

## 3. Checks for the PR body

- [x] 3.1 The probe (A1): in a scratch worktree with this branch, a story with a paragraph in `#49454f` on `var(--surface)`. It passes in `storybook-light` and fails in `storybook-dark` with a contrast of 1.98. Copy the lines of the report that name the project. The story is not committed.
- [x] 3.2 In the same worktree, without the probe and without the `@fontsource/poppins` imports of `preview.ts`: every story is green in both themes. If a colour fails, change its token when the token is wrong, else the component, and update the file list above.
- [x] 3.3 The number of stories per theme (A2), the same in both: `pnpm --filter @supertool/storybook exec vitest run --project 'storybook*-light'`, then `-dark`. It was 113.
- [x] 3.4 `git diff origin/main` has no new `a11y` parameter and no rule turned off (A3).
- [ ] 3.5 The time of the CI job `storybook` before and after (A4): before from the last run on `main`, after from the run of the pull request. It is known only when that run has ended, so the PR body gets it then.

## 4. Visual QA, docs and archive

- [x] 4.1 Visual QA through `docs/ai/knowledge/visual-qa.md`, light and dark: the stories `Default` and `AsButton` of `UnderlineLink`, and the link of the sign-in page, which must look as before.
- [ ] 4.2 The visual baselines of `apps/e2e` do not change (A6): no page has an `UnderlineLink` as a button. The e2e job of the pull request confirms it.
- [x] 4.3 `apps/storybook/AGENTS.md`: replace "The stories run in the `light` theme only" and the paragraph about two projects. Say that every story runs in both themes, which four projects there are, that the project in the report names the theme, how to run one theme (`--project`), what `vitest.config.test.mts` is for, and that a story does not set `globals.theme`, because that would replace the theme of the project.
- [x] 4.4 Row 13 of DEBT-06: "done in #328" with one line on how.
- [x] 4.5 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-accessibility-check-stories-dark-theme/`. There is no delta to apply.
- [x] 4.6 A true `Knowledge delta:` line for the PR body; it names `apps/storybook/AGENTS.md`.
- [x] 4.7 `pnpm turbo run test --filter=@supertool/storybook --filter=@supertool/ui --force`, then `pnpm gates` green in the last commit of the branch.
