import type { FC } from 'react';

import type { FetchRecipeResult } from '@supertool/features/src/recipe-view/api/fetch-recipe';
import { RecipeSavedNotice } from '@supertool/features/src/recipe-view/ui/RecipeSavedNotice';
import { RecipeView } from '@supertool/features/src/recipe-view/ui/RecipeView';

import { RecipeMessage } from './recipe-message/RecipeMessage';
import { RecipesLayout } from './recipes-layout/RecipesLayout';

interface Props {
  recipeResult: Exclude<FetchRecipeResult, { status: 'notFound' }>;
  isSaved: boolean;
}

export const RecipeScreen: FC<Props> = ({ recipeResult, isSaved }) => {
  if (recipeResult.status === 'error') {
    return <RecipeMessage copyKey="error" />;
  }

  return (
    <RecipesLayout>
      {isSaved && <RecipeSavedNotice />}
      <RecipeView recipe={recipeResult.recipe} />
    </RecipesLayout>
  );
};
