'use server';

import { createCreateCategoryAction } from '@supertool/features/src/categories-manage/api/create-create-category-action';
import type { DeleteCategoryInput } from '@supertool/features/src/categories-manage/api/create-delete-category-action';
import { createDeleteCategoryAction } from '@supertool/features/src/categories-manage/api/create-delete-category-action';
import type { UpdateCategoryInput } from '@supertool/features/src/categories-manage/api/create-update-category-action';
import { createUpdateCategoryAction } from '@supertool/features/src/categories-manage/api/create-update-category-action';
import type { CategoryFormValues } from '@supertool/features/src/categories-manage/model/category-form-schema';
import type { DeleteCategoryState } from '@supertool/features/src/categories-manage/model/delete-category-state';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';

import { createServerPorts } from '../composition/create-server-ports';

export const createCategory = async (values: CategoryFormValues): Promise<ActionState> =>
  createCreateCategoryAction(await createServerPorts())(values);

export const updateCategory = async (input: UpdateCategoryInput): Promise<ActionState> =>
  createUpdateCategoryAction(await createServerPorts())(input);

export const deleteCategory = async (input: DeleteCategoryInput): Promise<DeleteCategoryState> =>
  createDeleteCategoryAction(await createServerPorts())(input);
