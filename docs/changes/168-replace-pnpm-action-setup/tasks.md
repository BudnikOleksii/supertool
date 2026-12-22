# Tasks

Read `design.md` first. A composite action has no unit test in this repo: its test is the CI run of the pull request (section 4). `.github/**` is a risky path, so the PR needs the owner's `approved` label.

## 1. The action

- [ ] 1.1 `.github/actions/setup-pnpm-node-deps/action.yaml`: replace the "Set up pnpm" step with the one in design §1. The guard step, "Set up Node.js" and "Install dependencies" stay byte for byte the same.
- [ ] 1.2 Check the pin: `gh api repos/pnpm/setup/commits/v3.2.0 --jq .sha` prints the SHA in the file.
- [ ] 1.3 `.github/actions/env-versions/action.yml`: the description names `pnpm/setup` instead of the old action. The `node_version` value is not touched.

## 2. Docs

- [ ] 2.1 `docs/modernization/tasks/DEP-08-automated-updates.md`, Follow-ups: the first item says that it is done in #168: CI installs pnpm with `pnpm/setup`, pinned by SHA. It no longer names the old action.
- [ ] 2.2 `docs/modernization/workstreams/ws4-sdd.md`, pilot backlog row 9: the title says "Install pnpm in CI with `pnpm/setup`", and the notes name #168. Keep the risky-path note.
- [ ] 2.3 `git grep -n 'action-setup' -- . ':!docs/history' ':!docs/modernization/decisions.md' ':!docs/changes'` finds nothing.
- [ ] 2.4 `git diff main --stat` lists only the two action files, the two docs and this change folder.

## 3. Archive and gates

- [ ] 3.1 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-replace-pnpm-action-setup/` and fix its relative links for the new depth (there is no delta to apply).
- [ ] 3.2 `pnpm fmt:check` and `pnpm lint --force`.
- [ ] 3.3 `pnpm check:pinned-versions`.
- [ ] 3.4 `pnpm turbo run test --filter=@supertool/ops-scripts --force` (it reads the `env-versions` action).
- [ ] 3.5 The other gates of `docs/ai/knowledge/testing.md`: `pnpm type-check --force`, `pnpm stylelint --force`, `pnpm test --force`, `pnpm build --force`.
- [ ] 3.6 `pnpm afk:specs check`.

## 4. For the PR (evidence that exists only after the push)

Not checkboxes, because the folder is archived before the PR exists. The implementer copies this list into the report for the PR phase.

- Every job that uses the composite action is green in the PR's own run: `lint`, `arch-contour`, `fmt-check`, `type-check`, `stylelint`, `build`, `test`, `i18n-parity`, `client-drift`, `e2e`. None is skipped, because `.github/**` selects all of them.
- The PR body links the run and quotes the pnpm and Node.js lines of one job log (design §5).
- The PR body quotes a cache hit from a second run. The first run misses by design (§4). When no later push gives a second run, use `gh run rerun <run-id>` after the first one is complete.
- `Knowledge delta:` names the DEP-08 card and `ws4-sdd.md`; no `AGENTS.md` or architecture document describes the CI setup action.
