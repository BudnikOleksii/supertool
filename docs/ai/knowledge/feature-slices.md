# Feature slices

How the parts of a slice in `@supertool/features/src/<slice>` fit together, and the traps that cost time before. Loaded on demand. The `feature-slice` skill decides the shape of a slice and scaffolds it.

The rules live in `docs/architecture/target-architecture.md` (§3 segments, §4 slices and slots, §7 readers and actions, §11 messages and tests, §15 specs) and in `packages/features/AGENTS.md`.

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

## Server actions (T-40)

- `api/create-<verb>-<noun>-action.ts` exports `create<Name>Action = (ports) => async (input) => result` and the type `<Name>Action = ReturnType<typeof create<Name>Action>`. It starts with `import 'server-only'` and names only the ports it calls: `Pick<ServerPorts, 'backendApi'>`.
- `packages/app-shell/src/server-actions/<slice>.ts` holds `'use server'` and one short function per action, which calls the factory with `await createServerPorts()`. It has a test that proves the wiring.
- The page imports the bound action and passes it to the screen, which hands it on as `<verb>Action`. The component imports the **type** only.
- An action never throws for an expected failure. A mutation returns `ActionState` through `toActionState(error)`; an action that returns data has its own result type in `model/`.
- `redirect` throws to do its work: keep it outside the `try` that catches the API error.
- A reader (`fetch-*`) takes the port it needs as a parameter. The surface or a page loader passes it; it needs no binding.

## Slots

A feature never imports another feature. The host exposes a slot, and the surface fills it.

- **One place:** a `ReactNode` prop.
- **One per row:** a function, `renderRowActions({ id, … }) => ReactNode`. It works **only while every component between the surface and the row is a server component**, because a function cannot cross into a client component. Check each file on the way for `'use client'`, and check who imports it: a file without the directive is a client component too when a client component imports it.
- **A client component on the way:** it takes ready elements. The surface (or a server component below it) builds them, for example as a record by row id.
- Type-check and unit tests do **not** catch a function that crosses the boundary. It fails when the page is rendered: open the page in the running app or let e2e do it.
- The slot function takes only what the row knows. What the surface knows (period, page, filters) stays in the closure, so those props disappear from the components between.

## Message keys (T-49)

1. Add the namespace, named after the slice in camelCase, to `packages/shared/config/src/i18n/i18n-namespace.ts` and to the map of each tool that shows it, `apps/<app>/src/i18n/constants/localization-messages-file-name-by-namespace.ts`.
2. Rebuild `config`, or the tests read the old constant: `pnpm turbo run build --filter=@supertool/core --filter=@supertool/config`.
3. Move the keys to `messages/en/<slice>.json` **and** `messages/uk/<slice>.json` in the same commit. Texts do not change.
4. `git grep` every moved key, also the ones built from a variable (`translate(format)`, `errors.<CODE>`).
5. A key that another scenario still reads is **copied**, and the original stays. Record it in a DEBT card with what removes the original.
6. `pnpm i18n:parity` compares en with uk. It does not find a key that nobody reads or a key that is missing in both.

Error codes are shown by `ActionErrorMessage` of `entities/session` (T-117); the slice passes the translator of its own `errors`.

## Spec and tests

- The behaviour of a slice is in `docs/specs/<capability>/spec.md`; the format is `docs/sdd/spec.md` §9.1. `pnpm afk:specs check` validates the syntax. Leave the requirements of other slices alone.
- **Every scenario has a test**: a pure rule in `model`, a server outcome in `api`, an interaction in `ui`, a whole flow in e2e. A scenario without a test gets a test, not a softer scenario.
- See each new test fail once, against the old code or with a temporary mutation, and say in the PR body how. Do both in a scratch worktree, not in your own (`.claude/skills/afk-team-lead/phase-rules.md`, "Old or broken code").
- **A changed delete of user data, session or import has an e2e or integration test** through its real boundary, in the same PR. Unit tests with a hand-written input do not count: nothing would notice that the page stopped passing one filter. See "transactions: delete inside a view of the list" in `apps/e2e/src/specs/transactions.spec.ts`.
- **An item you leave has an owner and a trigger**: a row in a DEBT card, not only a line in the PR body.

## A package a slice imports for the first time

A worktree resolves packages from the `node_modules` of the checkout around it, so a missing dependency stays hidden until CI. Declare every package a slice imports in `packages/features/package.json` (`workspace:*` or `catalog:`; `react`, `next` and `next-intl` are peer dependencies), and look at the jobs `type-check` and `build` of the pull request before you call it done.

## Moving code between packages

- `git mv` first, in a commit that changes import paths only; the reshape is a second commit, so that the reviewer sees the real change.
- The old code is deleted in the same PR. No copy stays behind, and no re-export stands in for it.
- A defect you find on the way is reported, not fixed in the move.

## What went wrong before

| What happened | Do this |
|---|---|
| Four tests failed with `ECONNREFUSED` after a long `describe` was split: `afterAll(server.close)` stayed in the first block | Put shared hooks at file level before you split |
| The commit hook rejected tests and pages: `max-statements` allows 10, and each `it` in a `describe` counts | Split the `describe` by topic; move helpers to module level |
| An adapter needed a constant that lived in `config`, but adapters import only `core` | Move the constant to `core/src/primitives`. If `apps/api` imports it, say so in the PR body: it needs coordination |
| A component test failed with `Cannot find module 'next/navigation'`: `ActionErrorMessage` and every `Link` load `next-intl/navigation`, which Vitest cannot resolve | Mock `@supertool/lib/src/i18n-navigation/navigation` in the test, as both references do |
| An e2e case for page 2 of a search was not practical: an import drops the notes, and one page holds 50 rows | Use a type or category filter for paging cases, and imported rows |
| An e2e case stayed green with a wrong page count, because the list corrects a page that is out of range | Try the mutation before you claim what a test guards; keep the count in the unit test of the action |
| Tests did not see a new namespace | Rebuild `core` and `config` first |
| The `errors` keys looked like keys of the delete, but the bulk delete reads them too | Grep every key before you move it; copy the shared ones and record it in a DEBT card |
| The old redirect counted the pages of the unfiltered month, and lost the text search | List the URL parameters of the view in the plan, and test that each one survives the action |
| A test clicked "Cancel" while the transition was pending; the button was still disabled | Wait until the button is enabled, then click |
| A temporary QA spec inside the repository broke `lint` and `fmt:check` | Remove temporary files before the final gates; the final run is on the committed tree |
| A screenshot hid the message, because the click had scrolled the page | Scroll to the top before a capture, and check `scrollY` before you call it a defect |
| The PR body claimed a comparison that nobody had made | Write only what you ran; name what you did not check |
