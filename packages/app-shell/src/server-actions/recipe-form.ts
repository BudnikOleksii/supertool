'use server';

import type { SaveRecipeInput } from '@supertool/features/src/recipe-form/api/create-save-recipe-action';
import { createSaveRecipeAction } from '@supertool/features/src/recipe-form/api/create-save-recipe-action';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';

import { createServerPorts } from '../composition/create-server-ports';

export const saveRecipe = async (input: SaveRecipeInput): Promise<ActionState> =>
  createSaveRecipeAction(await createServerPorts())(input);
