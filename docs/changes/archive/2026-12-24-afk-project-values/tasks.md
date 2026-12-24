# Tasks

Story: #252

No behaviour change

The values of this project move from the scripts of `scripts/afk` into the block `project` of `afk.config.json`. The values themselves stay the same. The tests of sections 1 to 3 were written first and failed on the unchanged scripts.

## 1. Config (B1, B4)

- [x] 1.1 The schema requires `project` with `branchPrefix` and `storyTestPattern`, and allows no other key.
- [x] 1.2 The schema rejects a prefix that is empty or that git does not take at the start of a branch name.
- [x] 1.3 `loadConfig` puts the problems into its message, so a script that stops at the start names the key.

## 2. Branch prefix (B2, B3, B5)

- [x] 2.1 `requirements.mjs`: `parseStoryBranch(ref, config)` compares the prefix as text; `getStoryBranchPrefix(config, number)` builds `<prefix><issue>/`.
- [x] 2.2 `claim.mjs`, `afk-loop.mjs` and `pr-body.mjs` use the two functions, also in their messages.
- [x] 2.3 `gh.mjs` encodes each segment of a branch prefix in the URL: a prefix may hold `#` or `%`.
- [x] 2.4 Each of the four places has a test with the prefix `DOCKET-`, and `A.B-` has a test that it does not match `AxB-`.

## 3. Story tests (B1, B2)

- [x] 3.1 `review.mjs` turns `storyTestPattern` into a pattern and passes it to `evaluateStoryReview`.
- [x] 3.2 The test that compares the pattern with `apps/storybook/.storybook/main.ts` stays and reads the config.

## 4. Package name (B6)

- [x] 4.1 `scripts/afk/package.json` and the package map of the architecture lint say `afk`.

## 5. Docs and gates

- [x] 5.1 `docs/sdd/spec.md` §5 shows the block and says that a second repository changes the config only.
- [x] 5.2 `pnpm afk:specs check` and `pnpm gates`.
