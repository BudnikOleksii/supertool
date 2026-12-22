# Trend: reject a dateFrom that is not the first day of a month

## What and why

`GET /api/v1/analytics/trend` returns whole-month buckets, so a `dateFrom` in the middle of a month silently counts transactions from before the requested start. The endpoint now rejects such a request with 400 `VALIDATION_ERROR` (decision T-68, point 3).

This is a behaviour change of the API. The delta is in [`specs/dashboard/spec.md`](specs/dashboard/spec.md) (capability `dashboard`, which covers the `analytics` slice). The living spec `docs/specs/dashboard/spec.md` does not exist yet: archiving this change creates it with only the requirement of this story.

The money-tracker dashboard is not affected: `getTrailingMonthsRange` (`apps/money-tracker/src/utils/period.ts`) already builds the window from the first day of a month.

## Source

- Story: [issue #143](https://github.com/BudnikOleksii/supertool/issues/143). The behaviours and acceptance criteria are there.
- Origin: item 2 of [`DEBT-04`](../../../modernization/tasks/DEBT-04-api-robustness-tests.md).
- Pilot story 5 in [`ws4-sdd.md`](../../../modernization/workstreams/ws4-sdd.md), "Pilot backlog".

## Out of scope

- The other analytics endpoints, which keep accepting any day as `dateFrom`.
- `dateTo`, the trend SQL, the frontend and `apps/api/src/auth/**`.
- The OpenAPI contract and the generated client: the drift class is `no-op`, so the new rule is not described in `@ApiProperty`.

## Story candidates

- The trend has the same silent widening at its end: a `dateTo` in the middle of a month counts the whole of that month, including transactions after `dateTo` (`apps/api/src/modules/analytics/analytics.repository.ts:155` and the join on `date_trunc('month', t.date)`). It matters only to a direct API caller, because the dashboard sends the last day of a month; the story leaves `dateTo` out explicitly.
