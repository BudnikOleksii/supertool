import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { SaveRecipeAction } from '@supertool/features/src/recipe-form/api/create-save-recipe-action';
import { RecipeForm } from '@supertool/features/src/recipe-form/ui/RecipeForm';
import type { FetchRecipeResult } from '@supertool/features/src/recipe-view/api/fetch-recipe';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { RecipeMessage } from './recipe-message/RecipeMessage';
import { RecipesLayout } from './recipes-layout/RecipesLayout';

interface Props {
  recipeResult: Exclude<FetchRecipeResult, { status: 'notFound' }>;
  saveRecipeAction: SaveRecipeAction;
}

export const RecipeEditScreen: FC<Props> = ({ recipeResult, saveRecipeAction }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipesSurface}.edit`);

  if (recipeResult.status === 'error') {
    return <RecipeMessage copyKey="error" />;
  }

  return (
    <RecipesLayout>
      <Typography variant="title-l" tag="h1">
        {translate('title')}
      </Typography>
      <RecipeForm recipe={recipeResult.recipe} saveAction={saveRecipeAction} />
    </RecipesLayout>
  );
};
