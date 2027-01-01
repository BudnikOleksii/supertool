'use server';

import type { CreateRecipeInput } from '@supertool/features/src/recipe-form/api/create-create-recipe-action';
import { createCreateRecipeAction } from '@supertool/features/src/recipe-form/api/create-create-recipe-action';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';

import { createServerPorts } from '../composition/create-server-ports';

export const createRecipe = async (input: CreateRecipeInput): Promise<ActionState> =>
  createCreateRecipeAction(await createServerPorts())(input);
