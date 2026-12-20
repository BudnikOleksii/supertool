---
id: AI-03
title: Retire BMAD — remove skills and config, archive outputs, drop visual-QA PNGs
workstream: WS1
status: done
depends_on: []
touches: [_bmad/, _bmad-output/, .claude/skills/bmad-*, docs/history/, CLAUDE.md, .gitignore, skills-lock.json]
size: M
human_gate: false
---
## Goal
Remove BMAD from the repo while keeping its history readable, and drop about 32 MB of tracked noise.

## Context
- Decisions T-01 and T-20 (archive; drop PNGs without a history rewrite).
- Memory `story-cycle-autonomous-pipeline`.

## Scope
- **Delete**: the 44 `.claude/skills/bmad-*` skills and `_bmad/`, including the committed personal `config.user.toml`.
- **Archive with `git mv`** (keeps history) into `docs/history/bmad/`:
  - `_bmad-output/planning-artifacts/*`;
  - `_bmad-output/implementation-artifacts/*.md` (stories, retros, deferred-work, tech-debt notes, `sprint-status.yaml`).
- **Remove from the tree** (no history rewrite): `_bmad-output/implementation-artifacts/visual-qa/` (547 PNGs, 29 MB) and the `spike-reference-parity` captures.
- **Save open debt first.** Before deleting anything, grep the tech-debt and deferred-work docs for **open** items. Turn each into a follow-up card or a GitHub issue so nothing is lost.
- **CLAUDE.md**:
  - Point "Pattern authority" at `docs/history/bmad/planning-artifacts/architecture.md` until ARCH-01 lands.
  - Replace "every commit traces to a planned story" with "traces to a modernization card or a GitHub issue".
  - Keep the branch naming `TOOLS-<id>/…`.
- **`.gitignore`**: update the `.playwright-cli/` comment that mentions `_bmad-output`.
- **`story-cycle` stays.** It reads `sprint-status.yaml`, so mark it deprecated in its description and point to SDD-05.

## Acceptance criteria
- `git grep -n '_bmad'` finds matches only in `docs/history` and this card.
- Tracked size (`du -sh`) is about 30 MB smaller. Report the number in the PR.
- The PR lists every open debt item and where it now lives.

## Verification
Run `pnpm lint && pnpm fmt:check`, then the `git grep` checks above.

## Follow-ups
- Open debt of the BMAD ledger now lives in the cards DEBT-01 … DEBT-08 (see the task board).
- `git grep -n '_bmad'` still matches outside `docs/history` and this card in places this card must not touch:
  - `.agents/` (byte-identical skill copies), `.claude/agents/`, `.claude/commands/` — owned by AI-01, which deletes or rewrites them;
  - `.claude/settings.json` (`Bash(python3 _bmad/scripts/*)` allow rule) — AI-06, human-gated;
  - descriptive mentions in `docs/modernization/context/current-state.md` (the audit of 2026-12-20) and `docs/modernization/workstreams/ws1-ai-setup.md` (the plan), left as written.
- `.claude/rules/javascript.md` still says follow-up work belongs in "story files / epics / deferred-work.md" — AI-02 rewrites the rules.
- `CLAUDE.md` still carries stale "(Story 1.4+)" notes — AI-04.
- `.github/pull_request_template.md` and `.coderabbit.yaml` still speak in story terms beyond the paths fixed here — SDD-05 / AI-09.
