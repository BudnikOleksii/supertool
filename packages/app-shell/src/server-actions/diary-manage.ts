'use server';

import type { DeleteEntryInput } from '@supertool/features/src/diary-manage/api/create-delete-entry-action';
import { createDeleteEntryAction } from '@supertool/features/src/diary-manage/api/create-delete-entry-action';
import type { RecordDishInput } from '@supertool/features/src/diary-manage/api/create-record-dish-action';
import { createRecordDishAction } from '@supertool/features/src/diary-manage/api/create-record-dish-action';
import type { RecordFoodInput } from '@supertool/features/src/diary-manage/api/create-record-food-action';
import { createRecordFoodAction } from '@supertool/features/src/diary-manage/api/create-record-food-action';
import type { RecordNewDishInput } from '@supertool/features/src/diary-manage/api/create-record-new-dish-action';
import { createRecordNewDishAction } from '@supertool/features/src/diary-manage/api/create-record-new-dish-action';
import type { SetDailyLimitInput } from '@supertool/features/src/diary-manage/api/create-set-daily-limit-action';
import { createSetDailyLimitAction } from '@supertool/features/src/diary-manage/api/create-set-daily-limit-action';
import type { UpdateEntryInput } from '@supertool/features/src/diary-manage/api/create-update-entry-action';
import { createUpdateEntryAction } from '@supertool/features/src/diary-manage/api/create-update-entry-action';
import type { ChangeDiaryResult } from '@supertool/features/src/diary-manage/model/change-diary-result';

import { createServerPorts } from '../composition/create-server-ports';

export const recordFood = async (input: RecordFoodInput): Promise<ChangeDiaryResult> =>
  createRecordFoodAction(await createServerPorts())(input);

export const recordDish = async (input: RecordDishInput): Promise<ChangeDiaryResult> =>
  createRecordDishAction(await createServerPorts())(input);

export const recordNewDish = async (input: RecordNewDishInput): Promise<ChangeDiaryResult> =>
  createRecordNewDishAction(await createServerPorts())(input);

export const setDailyLimit = async (input: SetDailyLimitInput): Promise<ChangeDiaryResult> =>
  createSetDailyLimitAction(await createServerPorts())(input);

export const updateEntry = async (input: UpdateEntryInput): Promise<ChangeDiaryResult> =>
  createUpdateEntryAction(await createServerPorts())(input);

export const deleteEntry = async (input: DeleteEntryInput): Promise<ChangeDiaryResult> =>
  createDeleteEntryAction(await createServerPorts())(input);
