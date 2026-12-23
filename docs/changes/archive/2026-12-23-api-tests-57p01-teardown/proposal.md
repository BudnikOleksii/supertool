# The API test teardown waits until its connections are closed

## What and why

`pool.end()` of `pg-pool` resolves while the sockets of its clients are still open. The test helpers stop the Postgres container right after it, so Postgres can still send `57P01` to a client, and a pool without an `error` listener ends the test run. The helpers now wait until every client of the pool is closed. No error is ignored.

The cause named in the story was reproduced; how, and what happened, is in [`design.md`](design.md) §1.

No behaviour change

## Source

- Story: [issue #184](https://github.com/BudnikOleksii/supertool/issues/184). The behaviours, the scope and the acceptance criteria are there.
- Origin: item 14 of [`DEBT-03`](../../../modernization/tasks/DEBT-03-concurrency-multi-instance.md), and story 9b of the pilot backlog in [`ws4-sdd.md`](../../../modernization/workstreams/ws4-sdd.md).

## Out of scope

- `apps/api/src/**`, including the pools that `run-migrations.ts` and `run-seed.ts` open and end themselves (`design.md` §3).
- The retry settings of Vitest and CI, and the containers of the existing specs. The new spec starts one of its own.
