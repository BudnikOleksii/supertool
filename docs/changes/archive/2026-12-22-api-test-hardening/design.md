# Design

Decisions 1, 3 and 4 were tried on 2026-12-22 in a throwaway checkout of this branch.

## 1. The migrations test makes its own build (behaviour 4)

The turbo `test` task depends on `^build`, so `apps/api/dist` may be absent or stale when the specs run. The spec therefore builds the API itself, into a temporary directory, with the real `nest-cli.json`:

1. Create `apps/api/node_modules/.tmp/`, then a unique directory in it with `mkdtemp`.
2. Write a `tsconfig.json` there that extends `../../../tsconfig.build.json` and sets only `outDir: "./dist"`.
3. Run `node node_modules/@nestjs/cli/bin/nest.js build --path <that tsconfig>` from `apps/api` with `execFile` and `process.execPath` (the form `db:migrate` uses for drizzle-kit). A non-zero exit rejects, so the spec fails; it never skips.
4. Remove the temporary directory in `afterAll`.

Why this location: the Nest CLI refuses an `outDir` outside the project directory, and TypeScript finds `@types` by walking up from the tsconfig, so the system temp directory works for neither. `node_modules` is git-ignored and outside every lint, format and test glob.

Verified: the build takes about 3 seconds, writes the same layout as `dist` and does not touch `dist`. With a wrong SQL glob or a wrong `meta` glob the CLI only prints a warning and **exits 0**, so the test must compare the files; the exit code proves nothing.

Rejected:

- `dependsOn: ["build"]` for the `test` task: a run of vitest without turbo (`pnpm --filter @supertool/api test`) would still read a stale or absent `dist`.
- Building into the real `dist`: `deleteOutDir` would delete it under a running `pnpm dev`.
- Parsing the globs of `nest-cli.json` in the test: that tests a copy of the CLI's logic, not the build.

## 2. Shutdown order of `stopIntegrationApp` (behaviour 6)

The order stays: app, then pools, then container. Each step runs even when an earlier one rejected, and all pools are ended even when one rejects. After the container stop, the function throws the first rejection reason in that order (app, pools in list order, container). With no rejection it resolves as today. The signature does not change.

## 3. Deadline of `rawGet` (behaviour 8)

`rawGet` moves out of the security spec into `test/helpers/raw-http-client.ts` as `createRawHttpClient(() => baseUrl, timeoutMs)`, so its deadline can be tested against a stalled local server without Postgres. The deadline is `signal: AbortSignal.timeout(timeoutMs)`: it limits the whole exchange, while the `timeout` option of `http.request` only watches an idle socket and does not reject by itself.

The abort rejects through the `error` event of the request, also when the server stalls after the response headers. A connection that is dropped after the headers is reported on the response only, so both need an `error` listener that rejects. (Corrected during the implementation: the first version said that the abort is reported on the response only.)

The default is 4 seconds: below the 5-second default test timeout of vitest, so the helper's own error is the one that is reported.

## 4. The truncation header is covered over HTTP (behaviour 8)

It is cheap enough: one `INSERT … SELECT … FROM generate_series` of `MAX_EXPORT_ROWS + 1` rows took about 0.25 s and the export request about 0.1 s. The rows belong to a user of their own, so the counts of the other tests in the file do not change.
