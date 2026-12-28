# Tasks

Story: #397

No behaviour change of the apps: a lint rule, two agent instructions and the docs.

- [x] A guard has a test that fails without it (behaviour 1): `docs/ai/knowledge/testing.md`, the implementer and the local reviewer. It runs with the next story that the team lead implements: its report names a test for each guard. Over the next 25 stories the code reviewer has at most one finding of this kind.
- [x] `code-conventions/no-explanatory-comment` (behaviour 2). Proof: `pnpm lint:arch:fixtures`, `code-conventions.test.mjs`.
- [x] The record (behaviour 3): `docs/sdd/retros/2026-12-28.md`.
