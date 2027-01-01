import type { UseFormReturn } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import type { RecipeResponseDto } from '@supertool/core/src/api-contract/types.gen';

import type { RecipeFormValues } from '../../model/recipe-form-schema';

import { buildRecipeFormValues } from '../../model/build-recipe-form-values';
import { recipeFormSchema } from '../../model/recipe-form-schema';

export const useRecipeForm = (
  recipe: RecipeResponseDto | null,
  newName: string | undefined,
): UseFormReturn<RecipeFormValues> =>
  useForm<RecipeFormValues>({
    resolver: zodResolver(recipeFormSchema),
    defaultValues: buildRecipeFormValues(recipe, newName),
  });
