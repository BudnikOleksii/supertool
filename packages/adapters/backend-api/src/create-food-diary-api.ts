import type { FoodDiaryApi } from '@supertool/core/src/ports/backend-api';

import type { ResponseReader } from './create-response-reader';
import type { Client } from './generated/client';

import {
  DailyLimitApiService,
  DiaryDaysApiService,
  DiaryEntriesApiService,
  DiaryWeeksApiService,
} from './generated/sdk.gen';

export const createFoodDiaryApi = (client: Client, reader: ResponseReader): FoodDiaryApi => ({
  getToday: () => reader.readContent(DiaryDaysApiService.diaryDaysFindToday({ client })),
  getDay: (date) =>
    reader.readContent(DiaryDaysApiService.diaryDaysFindOne({ client, path: { date } })),
  getCurrentWeek: () => reader.readContent(DiaryWeeksApiService.diaryWeeksFindCurrent({ client })),
  getWeek: (date) =>
    reader.readContent(DiaryWeeksApiService.diaryWeeksFindOne({ client, path: { date } })),
  createEntry: (body) =>
    reader.readContent(DiaryEntriesApiService.diaryEntriesCreate({ client, body })),
  updateEntry: (id, body) =>
    reader.readContent(DiaryEntriesApiService.diaryEntriesUpdate({ client, path: { id }, body })),
  removeEntry: (id) =>
    reader.readNothing(DiaryEntriesApiService.diaryEntriesRemove({ client, path: { id } })),
  setDailyLimit: (body) => reader.readContent(DailyLimitApiService.dailyLimitSet({ client, body })),
});
