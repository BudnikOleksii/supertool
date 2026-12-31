# Tasks

Story: #466

## Proof of each behaviour

The tests are in `packages/features/src/diary-manage/`, if no other place is named. `screen` is `packages/surfaces/src/diary/ui/DiaryScreen.test.tsx`, `e2e` is `apps/e2e/src/specs/diary.spec.ts`.

| Behaviour | Proof |
|---|---|
| B1 | `screen`: "shows the day of the address ..."; `e2e`: "records two entries ..." |
| B2 | `screen`: "opens an empty today ..." |
| B3 | `RecordFoodForm.test.tsx`: "records food for the shown day ..."; `e2e`: "records two entries ...", "is filled in with the keyboard alone" |
| B4 | `DiaryEntryRows.test.tsx`: "show the quantity of a dish ..." |
| B5 | `DayNavigation.test.tsx`; `e2e`: "keeps the food of yesterday apart from today" |
| B6 | `parse-diary-search-params.test.ts`; `fetch-diary-day.test.ts`: "opens today for a day that the API refuses"; `e2e`: "opens today for an address ..." |
| B7 | `DiaryEntryRows.test.tsx`: "of a dish changes its ...", "of one-off food changes ..."; the calculation is tested in the API (#465) |
| B8 | `DiaryEntryRows.test.tsx`: "asks first"; `e2e`: "records two entries ..." |
| B9 | `diary-forms.test.ts`; `RecordFoodForm.test.tsx`: "says why ..."; `DiaryEntryRows.test.tsx`: "says why ..." |
| B10 | `RecordFoodForm.test.tsx`: "keeps the typed values ...", "sends one request for a double click"; `e2e`: "keeps the typed values when the connection is lost"; `screen`: "shows an error and no form ..." |
| B11 | `RecordFoodForm.test.tsx`: "records food for the shown day ...", "stays on its day ..."; `diary-actions.test.ts`: "compares the day ..." |

## Decisions

- One slice, `diary-manage`, for the day, the form and the entries, as `dishes-manage` has one for the list.
- The page always reads today too: it bounds the date field and tells "Next day" when to stop, so the browser clock is never asked.
- The address of today has no date. After a change on such an address the action compares the day with today; when midnight has passed, the component opens the address of the shown day, so the new entry does not vanish from the page.
- "Previous day", "Next day" and "Today" are `aria-disabled`, not `disabled`: a disabled button would lose the focus of the keyboard on arrival.
- `DateField` moved from `analytics` to `@supertool/ui`, because a feature does not import another one.
- `packages/shared/ui` ran only `*.test.tsx`. Its Vitest config now takes `*.test.ts` too, which also starts `get-choice.test.ts`.

## Implementation

- [x] 1. The port `foodDiary`, its adapter and its fake.
- [x] 2. The slice `diary-manage`, its actions and messages.
- [x] 3. The loader, the screen and the page.
- [x] 4. Stories, e2e and the living docs.
