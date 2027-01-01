# packages/shared/lib — `@supertool/lib`

Small single-purpose React and Next.js libraries without domain knowledge (architecture doc §1). No domain logic, no vendor SDKs; the only workspace packages it may import are `@supertool/core` and `@supertool/config`. Source package: no build, consumers transpile it.

## Commands

```bash
pnpm turbo run test --filter=@supertool/lib --force    # vitest + jsdom
pnpm --filter @supertool/lib type-check
pnpm --filter @supertool/lib lint
```

## Layout

```
src/<library>/<file>.ts        public: import @supertool/lib/src/<library>/<file>
src/<library>/<file>.test.ts   next to it
```

What exists today:

- `strict-context/create-strict-context.ts`: `createStrictContext<TValue>(name)` returns `[Context, useValue]`; `useValue` throws `"<name> is read outside its provider…"` when no provider is mounted. It is the only way to create a React context (`strict-context/no-direct-create-context`, T-53, §10); this directory is the only place allowed to call `createContext`.
- `ports-context/ports-context.ts`: `PortsContext` and `usePorts()`, which returns the `ClientPorts`. Only the declaration: `PortsProvider` of `@supertool/app-shell` builds the value. Only the smallest client component that needs a port calls `usePorts()`; `ui`, `model` and `lib` segments never do (`package-boundaries/shared-subpaths`). A test or a story mounts `PortsContext` with its own fake.
- `action-state/action-state.ts`: `ActionState`, what a server action returns to the client, and `INITIAL_ACTION_STATE`. `to-action-state.ts`: `toActionState(error)` turns an `AppError` into the error state and rethrows everything else, a framework throw such as `redirect` included (§9). The first migrated slice is its first caller. `use-dismissible-state.ts`: `useDismissibleState(state)` returns `{ visibleState, dismissMessage }`; a dismissed state is hidden until the next answer. It compares states by identity, so an answer with the same code and message is shown again.
- `i18n-navigation/`: `routing.ts` (locales, default locale, prefix), `navigation.ts` (`Link`, `redirect`, `usePathname`, `useRouter` that keep the locale prefix), `to-read-failure.ts` (`toReadFailure(error, locale)`, the `catch` of a read during a render: rethrows what is not an `AppError`, redirects `UNAUTHORIZED` to sign-in, answers `{ status: 'error' }` for the rest; T-114), `request-action.ts` (`requestAction(action)`, the call of a server action in the browser: a rejected call becomes `{ status: 'error', code: 'UNKNOWN' }`, a new object each time because `useDismissibleState` compares by identity, and a redirect is thrown on), `LatestQueryProvider.tsx` and `latest-query-context.ts` (the one owner of the query that the controls of a screen write: `useLatestQuery()` gives `latestQuery`, the address with the change that still loads, and `replaceQuery(nextQuery)`; a control builds its next query on `latestQuery`, so no control loses the change of another one; a screen mounts the provider around its content). The only directory of this package that may import Next.js or next-intl (T-45).
- `focus-after-pending/use-focus-after-pending.ts`: `useFocusAfterPending(isPending)` returns the ref of a button that is disabled while its request runs. A disabled button loses the focus; the hook gives it back after the answer, unless the user moved it.
- `debounce/use-debounced-callback.ts`: `useDebouncedCallback(callback, delayMs)`.
- `search-param/use-remove-search-param.ts`: `useRemoveSearchParam(name)` takes a parameter out of the address after the first render. A redirect carries a message that way, and a reload does not show it again.
- `search-field/use-search-field.ts`: `useSearchField({ urlSearch, onSearchChange, onClear })`, the text of a search field whose value lives in the URL: it reports a change after a pause and keeps newer text while the address of an older search loads.

## Facts that are not obvious

- `@supertool/ui` may import only `src/strict-context` from this package (`package-boundaries/shared-subpaths`).
