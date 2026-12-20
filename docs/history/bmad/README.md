# BMAD archive (read-only)

supertool was built with the BMAD method from 2026-06 to 2026-07 (epics 1–7, all done). BMAD was retired on 2026-12-20 by modernization card AI-03 (decisions T-01 and T-20). This folder keeps its outputs readable. Do not edit these files and do not add new ones.

| Folder | Content |
|---|---|
| `planning-artifacts/` | Product brief, PRD, `architecture.md` (the pattern authority until ARCH-01 lands), `epics.md`, readiness reports, the reference-parity gap backlog |
| `implementation-artifacts/` | The 40 story files, epic retros, `deferred-work.md`, tech-debt notes, `sprint-status.yaml`, the reference-parity spike inventories and capture logs |

Paths inside these files still use the old locations: `_bmad-output/planning-artifacts/…` and `_bmad-output/implementation-artifacts/…` map to the two folders here; `_bmad/` and `.claude/skills/bmad-*` were deleted.

## Open work

The open items of `deferred-work.md`, the tech-debt notes and the retros were carried into the cards `docs/modernization/tasks/DEBT-01` … `DEBT-08`. Those cards are the live list; the files here are only the source.

## Visual-QA screenshots

The 547 visual-QA PNGs and one axe report (29 MB, `_bmad-output/implementation-artifacts/visual-qa/`) were removed from the tree without a history rewrite. Story files still name them. `fc075f3` is the last commit on `main` that contains them:

```bash
git ls-tree -r --name-only fc075f3 -- _bmad-output/implementation-artifacts/visual-qa/
git show fc075f3:_bmad-output/implementation-artifacts/visual-qa/<story>/<file>.png > /tmp/<file>.png
```
