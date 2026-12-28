# Tasks

Story: #238

No behaviour change of the apps: only the afk scripts and the docs.

- [x] Read a transcript into numbers and names (`session-usage.mjs`; behaviours 1, 2 and 6). Proof: `session-usage.test.mjs`.
- [x] The store, its retention and `collect` (`usage-store.mjs`; behaviours 1, 2, 3 and 7). Proof: `usage-store.test.mjs`.
- [x] The runner stores each paid tick and goes on when it cannot (behaviours 1 and 2). Proof: `afk-loop.test.mjs`, "usage records".
- [x] `report`, `--days`, `--story` and `snapshot` (`stats.mjs`, `stats-report.mjs`; behaviours 4, 5 and 6). Proof: `stats.test.mjs`.
- [x] The first snapshot, T-159, the spec, the card and the board.
