# Tasks

Issue: #496

## Proof

| Change | Proof |
|---|---|
| The link of today names its date | `WeekScreen.test.tsx`: "opens the past days and today by their dates ..." |
| "Within the limit" is rendered | `WeekScreen.test.tsx`: "shows the days with their totals and states"; the story `EveryState` |
| No hover that stays after a tap | `mixins.hover`, which needs a device that can hover |
| A profile that cannot be read | `load-week-page.test.ts` |
| The week of the address, not the current one | `fetch-diary-week.test.ts`: the two weeks differ |

## Implementation

- [x] 1. The seven points of the issue.
