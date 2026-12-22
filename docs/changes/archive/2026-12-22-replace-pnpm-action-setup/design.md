# Design

Facts below were read on 2026-12-22 from the README, `action.yml` and `src/` of `pnpm/setup` v3.2.0, the pnpm docs, and the log of the `lint` job of CI run 51162625657 on `main`.

## 1. Only the pnpm step changes

The guard step, `actions/setup-node@v7` and the install step are not edited. The "Set up pnpm" step becomes:

```yaml
    # Pinned by commit SHA (T-60). This step only installs pnpm: Node.js comes from init-env
    # through setup-node, which also caches the store, and the last step installs dependencies.
    - name: Set up pnpm
      uses: pnpm/setup@731dfb6463bbd11c11fd0ee11fe00ed0e36d48a1 # v3.2.0
      with:
        install: false
        node-version-file: false
```

- `version` is not set: the action reads `packageManager` of the root `package.json`, as the old one did. Setting it would be a second place for the version.
- `install: false`: the default is `true`, which would install here and again in the last step, before the pinned Node.js is on `PATH`.
- `node-version-file: false`: without it the action finds the root `.nvmrc` and installs a second Node.js, from a source other than `init-env`.
- `cache` stays at its default `false` (section 3).
- `731dfb6…` is the commit of the tag. `v3.2.0` is an annotated tag, and `ab48ae0…` is its tag object, not the commit: do not pin that one.

The order stays pnpm, then Node.js: `setup-node` with `cache: pnpm` needs `pnpm` on `PATH`, and `pnpm/setup` needs no Node.js.

## 2. `actions/setup-node` stays

`runtime: node@<version>` could replace it, but `pnpm runtime set node` does not install `npm`, `npx` and `corepack` ([pnpm docs](https://pnpm.io/cli/runtime)). `npx` on the runner would then come from the image and belong to another Node.js. Keeping `setup-node` keeps `node`, `npm` and `npx` from one distribution at the `init-env` version, so the Playwright steps see the same tools as today.

## 3. `setup-node` keeps the store cache

`cache: true` of `pnpm/setup` was considered and rejected:

- Its key ends in the run id and a random UUID, so parallel jobs do not share one entry. After a lockfile change each of the ten jobs that use the composite action can save its own store (about 300 MB each today), and the repo is already above the 10 GB cache limit. `setup-node` uses one key per lockfile, so one job saves it.
- It prunes the store before saving. Open issues [#67](https://github.com/pnpm/setup/issues/67) and [#110](https://github.com/pnpm/setup/issues/110) report entries that restore almost nothing, and a save on every run when a dependency has an install script; this repo has such dependencies (`@swc/core`, `esbuild`).

`setup-node` keeps `cache-dependency-path: ./pnpm-lock.yaml`, so the key is the hash of the root lockfile, as today.

## 4. What will look different in the logs

- The store moves, because `PNPM_HOME` changes from `~/setup-pnpm/node_modules/.bin` to `~/setup-pnpm`. A cache entry is matched by key and path, so the first run after the change misses even when the key exists. This is expected; the second run is the proof of a hit.
- `pnpm/setup` always caches pnpm's lockfile verification log (under a kilobyte, key `pnpm-lockfile-verified-…`, also the lockfile hash). There is no input to turn it off, and pnpm verifies again when the lockfile or a policy changes.

## 5. Where the evidence is

No step is added to print versions. In any job that uses the composite action:

| Claim | Log line |
|---|---|
| pnpm version | `Done in … using pnpm v12.30.1`, step "Install dependencies" |
| Node.js version | `node: v26.15.1` under "Environment details", step "Set up Node.js" |
| Frozen, once | one `pnpm install --frozen-lockfile` in the job |
| Cache hit | `Cache restored from key: node-cache-Linux-x64-pnpm-<hash>`, step "Set up Node.js" |
