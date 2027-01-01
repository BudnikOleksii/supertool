import type { UseFormReturn } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import type { RecipeFormValues } from '../../model/recipe-form-schema';

import { EMPTY_INGREDIENT, EMPTY_STEP } from '../../model/empty-item';
import { recipeFormSchema } from '../../model/recipe-form-schema';

export const useRecipeForm = (): UseFormReturn<RecipeFormValues> =>
  useForm<RecipeFormValues>({
    resolver: zodResolver(recipeFormSchema),
    defaultValues: { name: '', ingredientList: [EMPTY_INGREDIENT], stepList: [EMPTY_STEP] },
  });
