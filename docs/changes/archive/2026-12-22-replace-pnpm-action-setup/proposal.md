# Replace pnpm/action-setup with pnpm/setup

## What and why

The composite action `.github/actions/setup-pnpm-node-deps/action.yaml` installs pnpm with `pnpm/action-setup@v6`, which supports pnpm 12 and earlier. This change installs pnpm with its successor `pnpm/setup`, pinned by commit SHA, so the next pnpm major is not blocked. Node.js, the store cache and the install step stay as they are (`design.md` says why).

No behaviour change

## Source

- Story: [issue #168](https://github.com/BudnikOleksii/supertool/issues/168). The scope, the required behaviour and the acceptance criteria are there.
- Origin: the first follow-up of [`DEP-08`](../../../modernization/tasks/DEP-08-automated-updates.md), and story 9 of the pilot backlog in [`ws4-sdd.md`](../../../modernization/workstreams/ws4-sdd.md).

## Out of scope

- The jobs of `.github/workflows/ci.yml`, their names and conditions; the versions of Node.js and pnpm; GitHub settings.
- `.github/dependabot.yml`: checked, no rule or comment names the old action, so it is not edited.
- `docs/modernization/decisions.md` (T-60) and `docs/history/**`: they keep the old name, as the story allows.

## Story candidates

- The exception list of T-60 (`docs/modernization/decisions.md:68`) still names `pnpm/action-setup`, which the repo no longer uses after this change. Rewording a decision is the owner's call; until then the row suggests a tag is allowed for an action nobody should add again.
- The Actions caches of the repo hold 10.9 GB in 36 entries (2026-12-22, `gh api repos/{owner}/{repo}/actions/cache/usage`), above GitHub's default limit of 10 GB, so older entries are evicted. A lockfile change stores about 300 MB for its pull request and again for `main` (`.github/actions/setup-pnpm-node-deps/action.yaml:29`). Saving only on `main`, or deleting the caches of closed pull requests, would keep useful entries longer.
