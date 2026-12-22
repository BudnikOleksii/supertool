---
name: create-pr
description: 'Push the current card/feature branch and open a PR against main (creates the branch first if still on main). Use when the user says "create a PR", "open a pull request", or after a code review passes.'
---

# Create PR

Push the current work as a pull request against `main`, following the supertool branching convention.

ARGUMENTS: optional card or issue ID (e.g. `AI-03` or `TOOLS-AI-03`). If omitted, derive it from the current branch name; ask only if it cannot be derived.

## Steps

1. Run `git branch --show-current` and `git status --short` to understand the starting state.
2. **If already on a `TOOLS-*` branch** (the normal case): skip to step 4.
3. **If on `main`**: analyze all current changes (staged, unstaged, untracked), generate a brief kebab-case slug describing what was done, then create and checkout `TOOLS-<id>/<slug>` (e.g. `TOOLS-AI-03/retire-bmad`). Never commit to `main`.
4. If uncommitted changes exist, stage ALL of them and commit with a generated conventional-commit message (commitlint-enforced). If everything is already committed, do not create an empty commit.
5. Push with `pnpm push` (T-83). It refuses a dirty tree, so commit first. It runs the architecture contour and, when the commits can affect the app, the e2e suite under the machine lock `devserver` (it may wait for another run: wait with it), stamps the verified SHA, then pushes the branch to origin with `-u` and checks that the remote ref is at `HEAD`. If the checks fail, fix the cause; never push with `--no-verify` and never write the stamp by hand (that is a `--no-verify`). Quote its output as the e2e evidence in the test plan. A plain `git push` still works and runs the same checks in the pre-push hook, but the SSH connection may idle out during a long e2e wait.
6. Create the pull request against `main` using `gh` CLI:
   - Title: the head commit's subject line
   - Body: use the format below
   - Labels: only from the repository's existing label set (`gh label list`) — do not invent new labels
   - Assignee: the current user

```markdown
## Summary
<bullet points summarizing the changes>

## Test plan
<checklist of testing steps — quality gates run, specs added, manual proofs>
```

7. Return the PR URL.

## Constraints

- Branch names always follow `TOOLS-<id>/<brief description>`.
- Every commit must trace to a modernization card or a GitHub issue and be conventional-commit formatted.
- Do not merge the PR — merging happens after CodeRabbit review and CI pass (NFR2).
