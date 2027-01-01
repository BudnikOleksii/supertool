'use server';

import type { StoreDishResult } from '@supertool/entities/src/dish/api/store-dish';
import type { DishFormValues } from '@supertool/entities/src/dish/model/dish-form-schema';
import { createAddProductAction } from '@supertool/features/src/recipe-form/api/create-add-product-action';
import type {
  SaveRecipeInput,
  SaveRecipeResult,
} from '@supertool/features/src/recipe-form/api/create-save-recipe-action';
import { createSaveRecipeAction } from '@supertool/features/src/recipe-form/api/create-save-recipe-action';

import { createServerPorts } from '../composition/create-server-ports';

export const saveRecipe = async (input: SaveRecipeInput): Promise<SaveRecipeResult> =>
  createSaveRecipeAction(await createServerPorts())(input);

export const addProduct = async (values: DishFormValues): Promise<StoreDishResult> =>
  createAddProductAction(await createServerPorts())(values);
