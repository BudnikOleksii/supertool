# Slice migration

How to move one user scenario out of `apps/money-tracker` into `@supertool/features/src/<slice>`. Loaded on demand. The `slice-migration` skill runs this procedure; the `feature-slice` skill decides the shape of the slice.

The rules live in `docs/architecture/target-architecture.md` (§3 segments, §4 slices and slots, §7 readers and actions, §11 messages and tests, §15 specs) and in `packages/features/AGENTS.md`. This page holds the order of work, the plan template and the traps.

## The two references

Copy their shape, not their text.

| | `transactions-export` | `transaction-delete` |
|---|---|---|
| Copy it for | an action that returns data; a component that a page renders directly | a mutation with `ActionState`, `revalidatePath` and a redirect; a component that fills a slot of its host |
| Component | `packages/features/src/transactions-export/ui/ExportMenu.tsx` | `packages/features/src/transaction-delete/ui/TransactionRowActions.tsx` |
| Hook with the pending and error state | `ui/export-menu/use-export-menu.ts` | `ui/transaction-row-actions/use-delete-transaction.ts` |
| Action factory | `api/create-export-transactions-action.ts` | `api/create-delete-transaction-action.ts` |
| Binding | `packages/app-shell/src/server-actions/transactions-export.ts` | `packages/app-shell/src/server-actions/transaction-delete.ts` |
| Messages | `transactions-export.json` | `transaction-delete.json` |
| Spec | `docs/specs/import-export/spec.md` | `docs/specs/transactions/spec.md` |

## Ground rules

- **The whole scenario at once.** The old code is deleted in the same PR. No copy stays behind, and no re-export stands in for it.
- **No behaviour change**, except the debt items that the card gives to this slice. Each of those is a fix with its own test and its own line in the PR body. A defect you find on the way is reported, not fixed.
- **Move first, reshape second**, in separate commits, so that git shows the rename and the reviewer sees the real change.
- **Read, never copy.** A slice may read a source that is not migrated yet only when the contour allows the import. A feature never imports an app. What the app still owns reaches the slice as a prop.

## Procedure

1. **Read** the slice's row and its debt items in the card, its files in `docs/architecture/inventory.md` (made at the start of the migration: check it against the tree), and every consumer (`git grep`).
2. **Write the plan** with the template below, before any code moves. It becomes part of the PR body.
3. **Move** with `git mv`, tests and styles included. Commit when the lint hook accepts it: import paths are fixed in this commit, nothing else.
4. **Switch the consumers** to the new paths.
5. **Reshape**: action factory and binding, action as a prop, own namespace, private directories, model types, debt items.
6. **Delete** what has no consumer left: old files, message keys, exports, dependencies in `package.json`, empty directories.
7. **Lower the limits**: `pnpm lint:arch` fails when a count drops below its limit; `pnpm lint:arch:lower-limits` writes the new one. A limit never rises.
8. **Write the baseline spec** and match every scenario with a test.
9. **Update the documents**: the layout list and the "Debt by slice" table of `packages/features/AGENTS.md`, the card, and the `AGENTS.md` of every other package you touched.
10. **Prove it**: the gates with `--force`, the clean clone check, visual QA (`docs/ai/knowledge/visual-qa.md`), and a green job `e2e` in the pull request.

### Commit order

`git mv` → switch consumers → reshape → delete → debt table. Two of these steps may share a commit when the tree would not type-check between them. The `git mv` commit never holds a reshape.

## Plan template

```markdown
## Slice: <slice> — capability <capability>

### Inventory
- Sources: <every file, with its tests and styles>
- Consumers: <who imports each source>
- Server actions and readers: <name, returns data or ActionState, what it revalidates, where it redirects>
- Message keys: <namespace.key → who else reads it>
- Lint exceptions and limits: <rule, count today → count after>
- Tests: <unit, component, e2e specs that cover the scenario today>
- Debt items of the card: <id → fix, or close with a reason>

### Decisions
- Segments: <only the ones needed>
- Actions: <factory → binding → the page that passes it → the component that calls it>
- Slots: exposes <…>, fills <…>; server components all the way? <yes: function / no: ready elements>
- State: <URL, useState, reducer, store> and why
- Namespace: <name>
- Moves to `entities`: <what, and its second consumer>

### Mapping
| Before | After |
|---|---|
| <file> | <file, or "deleted"> |

### Scenarios
| Scenario of the spec | Test (file, name) |
|---|---|
| <name> | <path: "test name"> |

### Debt left
| What | Goes away with |
|---|---|
```

## Server actions (T-40)

- `api/create-<verb>-<noun>-action.ts` exports `create<Name>Action = (ports) => async (input) => result` and the type `<Name>Action = ReturnType<typeof create<Name>Action>`. It starts with `import 'server-only'` and names only the ports it calls: `Pick<ServerPorts, 'backendApi'>`.
- `packages/app-shell/src/server-actions/<slice>.ts` holds `'use server'` and one short function per action, which calls the factory with `await createServerPorts()`. It has a test that proves the wiring.
- The page imports the bound action and passes it down as `<verb>Action`. The component imports the **type** only.
- An action never throws for an expected failure. A mutation returns `ActionState` through `toActionState(error)`; an action that returns data has its own result type in `model/`.
- `redirect` throws to do its work: keep it outside the `try` that catches the API error.
- A reader (`fetch-*`) takes the port it needs as a parameter. The page passes it; it needs no binding.

## Slots

A feature never imports another feature. The host exposes a slot, and the page fills it.

- **One place:** a `ReactNode` prop.
- **One per row:** a function, `renderRowActions({ id, … }) => ReactNode`. It works **only while every component between the page and the row is a server component**, because a function cannot cross into a client component. Check each file on the way for `'use client'`, and check who imports it: a file without the directive is a client component too when a client component imports it.
- **A client component on the way:** it takes ready elements. The page (or a server component below it) builds them, for example as a record by row id.
- Type-check and unit tests do **not** catch a function that crosses the boundary. It fails when the page is rendered: open the page in the running app or let e2e do it.
- The slot function takes only what the row knows. What the page knows (period, page, filters) stays in the closure, so those props disappear from the components between.

## Message keys (T-49)

1. Add the namespace, named after the slice in camelCase, to `packages/shared/config/src/i18n/i18n-namespace.ts` and to `apps/money-tracker/src/i18n/constants/localization-messages-file-name-by-namespace.ts`.
2. Rebuild `config`, or the tests read the old constant: `pnpm turbo run build --filter=@supertool/core --filter=@supertool/config`.
3. Move the keys to `messages/en/<slice>.json` **and** `messages/uk/<slice>.json` in the same commit. Texts do not change.
4. `git grep` every moved key, also the ones built from a variable (`translate(format)`, `errors.<CODE>`).
5. A key that another scenario still reads is **copied**, and the original stays. Record it as debt with the slice that removes the original.
6. `pnpm i18n:parity` compares en with uk. It does not find a key that nobody reads or a key that is missing in both.

Error codes are shown by `ActionErrorMessage` of `entities/session` (T-117); the slice passes the translator of its own `errors`.

## Baseline spec (T-56)

- The file is `docs/specs/<capability>/spec.md`, with the capability from the card; the format is `docs/sdd/spec.md` §9.1. Add your requirements to the file and leave those of other slices alone. `pnpm afk:specs check` validates the syntax.
- Describe what the user sees **today**, not the code. Read the old tests and the messages, then try the screen.
- **Every scenario has a test**, and the plan names it: a pure rule in `model`, a server outcome in `api`, an interaction in `ui`, a whole flow in e2e. A scenario without a test gets a test, not a softer scenario.
- See each new test fail once, against the old code or with a temporary mutation, and say in the PR body how. Do both in a scratch worktree, not in your own (`.claude/skills/afk-team-lead/phase-rules.md`, "Old or broken code").

## What the reviewer asks for

The process agreements of `docs/sdd/spec.md` §3.3 apply to a migration too. These came up in the first review of the two reference slices:

- **A changed delete of user data, session or import has an e2e or integration test** through its real boundary, in the same PR. Unit tests with a hand-written input do not count: nothing would notice that the page stopped passing one filter. See "transactions: delete inside a view of the list" in `apps/e2e/src/specs/transactions.spec.ts`.
- **An item you leave has an owner and a trigger**: a row in a DEBT card or in "Debt by slice", not only a line in the PR body.
- **A PR that touches a controller or a DTO** states the drift class of the generated client (`no-op`, `additive-only`, `regenerated`), checked with `pnpm generate:client`.
- **Visual QA names its source**: the checkout that served `:3000`, the data it ran on, and that changed data was restored or thrown away.

## Debt

One row per item in "Debt by slice" of `packages/features/AGENTS.md`: what is left and which card or PR removes it. A row without an owner is not allowed. When your slice removes the reason of another slice's row, delete that row.

## Clean clone check

A worktree resolves packages from the `node_modules` of the checkout around it, so a missing dependency stays hidden until CI. Every package a slice imports is declared in `packages/features/package.json` (`workspace:*` or `catalog:`; `react`, `next` and `next-intl` are peer dependencies). Before you push a slice that adds an import of a package:

1. Commit, then `git clone` the worktree into a new directory made with `mktemp -d` (outside the repository).
2. There: `pnpm install --frozen-lockfile`, `pnpm type-check --force`, `pnpm build --force`. The build is a heavy run: take the machine lock (`node scripts/ops/machine-lock.mjs run heavy -- pnpm build --force`).
3. Remove the directory. If the guard refuses the removal, report the path.

## Several slices at once

The slices of ARCH-08 run in parallel and meet in a few files. Keep your change there small, and expect to merge `main`:

| File | On a conflict |
|---|---|
| `i18n-namespace.ts`, the file-name map | Keep both entries, in alphabetical order |
| `packages/lint-config/architecture-limits.json` | Take the version of `main`, then run `pnpm lint:arch:lower-limits` |
| `pnpm-lock.yaml` | Take the version of `main`, then `pnpm install` |
| `packages/features/AGENTS.md`, `docs/specs/<capability>/spec.md` | Keep both parts |
| A `page.tsx` that two slices change | Read both changes; the page composes both |

## What went wrong in the two reference slices

| What happened | Do this |
|---|---|
| Four tests failed with `ECONNREFUSED` after a long `describe` was split: `afterAll(server.close)` stayed in the first block | Put shared hooks at file level before you split |
| The commit hook rejected tests and pages: `max-statements` allows 10, and each `it` in a `describe` counts | Split the `describe` by topic; move helpers to module level, like `prepareRenderRowActions` in the transactions page |
| An adapter needed a constant that lived in `config`, but adapters import only `core` | Move the constant to `core/src/primitives`. If `apps/api` imports it, say so in the PR body: it needs coordination |
| A component test failed with `Cannot find module 'next/navigation'`: `ActionErrorMessage` and every `Link` load `next-intl/navigation`, which Vitest cannot resolve | Mock `@supertool/lib/src/i18n-navigation/navigation` in the test, as both references do |
| An e2e case for page 2 of a search was not practical: an import drops the notes, and one page holds 50 rows | Use a type or category filter for paging cases, and imported rows |
| An e2e case stayed green with a wrong page count, because the list corrects a page that is out of range | Try the mutation before you claim what a test guards; keep the count in the unit test of the action |
| Tests did not see a new namespace | Rebuild `core` and `config` first |
| The `errors` keys looked like keys of the delete, but the bulk delete reads them too | Grep every key before you move it; copy the shared ones and record the debt |
| The old redirect counted the pages of the unfiltered month, and lost the text search | List the URL parameters of the view in the plan, and test that each one survives the action |
| A test clicked "Cancel" while the transition was pending; the button was still disabled | Wait until the button is enabled, then click |
| A temporary QA spec inside the repository broke `lint` and `fmt:check` | Remove temporary files before the final gates; the final run is on the committed tree |
| A screenshot hid the message, because the click had scrolled the page | Scroll to the top before a capture, and check `scrollY` before you call it a defect |
| The PR body claimed a comparison that nobody had made | Write only what you ran; name what you did not check |
