'use server';

import type { DeleteRecipeInput } from '@supertool/features/src/recipe-delete/api/create-delete-recipe-action';
import { createDeleteRecipeAction } from '@supertool/features/src/recipe-delete/api/create-delete-recipe-action';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';

import { createServerPorts } from '../composition/create-server-ports';

export const deleteRecipe = async (input: DeleteRecipeInput): Promise<ActionState> =>
  createDeleteRecipeAction(await createServerPorts())(input);
