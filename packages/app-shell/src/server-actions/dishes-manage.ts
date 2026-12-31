'use server';

import type { CreateDishInput } from '@supertool/features/src/dishes-manage/api/create-create-dish-action';
import { createCreateDishAction } from '@supertool/features/src/dishes-manage/api/create-create-dish-action';
import type { DeleteDishInput } from '@supertool/features/src/dishes-manage/api/create-delete-dish-action';
import { createDeleteDishAction } from '@supertool/features/src/dishes-manage/api/create-delete-dish-action';
import type { UpdateDishInput } from '@supertool/features/src/dishes-manage/api/create-update-dish-action';
import { createUpdateDishAction } from '@supertool/features/src/dishes-manage/api/create-update-dish-action';
import type { SaveDishResult } from '@supertool/features/src/dishes-manage/model/save-dish-result';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';

import { createServerPorts } from '../composition/create-server-ports';

export const createDish = async (input: CreateDishInput): Promise<SaveDishResult> =>
  createCreateDishAction(await createServerPorts())(input);

export const updateDish = async (input: UpdateDishInput): Promise<SaveDishResult> =>
  createUpdateDishAction(await createServerPorts())(input);

export const deleteDish = async (input: DeleteDishInput): Promise<ActionState> =>
  createDeleteDishAction(await createServerPorts())(input);
