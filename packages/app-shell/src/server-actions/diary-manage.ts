'use server';

import type { DeleteEntryInput } from '@supertool/features/src/diary-manage/api/create-delete-entry-action';
import { createDeleteEntryAction } from '@supertool/features/src/diary-manage/api/create-delete-entry-action';
import type { RecordFoodInput } from '@supertool/features/src/diary-manage/api/create-record-food-action';
import { createRecordFoodAction } from '@supertool/features/src/diary-manage/api/create-record-food-action';
import type { UpdateEntryInput } from '@supertool/features/src/diary-manage/api/create-update-entry-action';
import { createUpdateEntryAction } from '@supertool/features/src/diary-manage/api/create-update-entry-action';
import type { ChangeDiaryResult } from '@supertool/features/src/diary-manage/model/change-diary-result';

import { createServerPorts } from '../composition/create-server-ports';

export const recordFood = async (input: RecordFoodInput): Promise<ChangeDiaryResult> =>
  createRecordFoodAction(await createServerPorts())(input);

export const updateEntry = async (input: UpdateEntryInput): Promise<ChangeDiaryResult> =>
  createUpdateEntryAction(await createServerPorts())(input);

export const deleteEntry = async (input: DeleteEntryInput): Promise<ChangeDiaryResult> =>
  createDeleteEntryAction(await createServerPorts())(input);
