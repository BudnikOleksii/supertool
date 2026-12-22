# packages/entities — `@supertool/entities`

The domain concepts that two or more slices use: types, pure rules, shared **reads** and UI atoms (architecture doc §4). No mutation, no orchestration, no store. With one consumer the code stays in that feature. Source package: no build, no `exports` map, no barrel file.

## Commands

```bash
pnpm turbo run test --filter=@supertool/entities --force    # vitest + jsdom
pnpm --filter @supertool/entities type-check
pnpm --filter @supertool/entities lint
```

## Layout

`src/<slice>/<segment>/<file>`, segments `ui`, `api`, `model`, `lib` with the import direction `ui → api → model → lib` (T-47). Import exactly `@supertool/entities/src/<slice>/<segment>/<file>`.

- `session/`: `model/profile` (`Profile`), `api/fetch-profile` (`null` when the profile cannot be read, because the landing and the auth pages render without the API), `api/fetch-profile-locale`. It knows nothing about Money Tracker (T-42).
- `category/`: `model/category-hierarchy` (the two-level tree, the descendants of a category), `model/get-category-label` (`Parent / Child`), `api/fetch-category-list` (takes the `locale`), `ui/CategoryPicker` (the two-pane picker of the transaction form and filters; keyboard behaviour in `docs/specs/categories/spec.md`). The picker reads the namespace `category`; the app that renders it ships the message file.

## Rules

- An entity never imports another entity, in no form (T-43, `slice-boundaries/no-cross-slice-import`). The code that uses both combines them.
- **A reader** is `cache((api, …params) => …)` in `api/`, starts with `import 'server-only'` and takes the member of `BackendApi` that it calls, not the whole container (T-40). A server component passes `(await getServerPorts()).backendApi.<member>`, which is the same object during one request, so `cache` works.
- A reader that has to redirect takes the `locale` and catches with `toReadFailure(error, locale)` of `@supertool/lib/src/i18n-navigation/to-read-failure` (T-114): `next-intl/server` is not allowed in this layer.
- A reader that a client component calls has its `'use server'` entry in `packages/app-shell/src/server-actions/`.
- Money stays a string, as in the API contract.
- Tests answer the port with `createFakeBackendApi` from `@supertool/port-fakes` and mock `server-only`.
