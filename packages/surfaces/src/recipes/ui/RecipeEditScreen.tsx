import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { FetchDishChoiceResult } from '@supertool/entities/src/dish/api/fetch-dish-choice';
import type { AddProductAction } from '@supertool/features/src/recipe-form/api/create-add-product-action';
import type { SaveRecipeAction } from '@supertool/features/src/recipe-form/api/create-save-recipe-action';
import { RecipeForm } from '@supertool/features/src/recipe-form/ui/RecipeForm';
import type { FetchRecipeResult } from '@supertool/features/src/recipe-view/api/fetch-recipe';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { RecipeMessage } from './recipe-message/RecipeMessage';
import { RecipesLayout } from './recipes-layout/RecipesLayout';

interface Props {
  recipeResult: Exclude<FetchRecipeResult, { status: 'notFound' }>;
  dishChoice: FetchDishChoiceResult;
  saveRecipeAction: SaveRecipeAction;
  addProductAction: AddProductAction;
}

export const RecipeEditScreen: FC<Props> = ({
  recipeResult,
  dishChoice,
  saveRecipeAction,
  addProductAction,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipesSurface}.edit`);

  if (recipeResult.status === 'error') {
    return <RecipeMessage copyKey="error" />;
  }

  return (
    <RecipesLayout>
      <Typography variant="title-l" tag="h1">
        {translate('title')}
      </Typography>
      <RecipeForm
        recipe={recipeResult.recipe}
        dishList={dishChoice.status === 'success' ? dishChoice.dishList : null}
        saveAction={saveRecipeAction}
        addProductAction={addProductAction}
      />
    </RecipesLayout>
  );
};
