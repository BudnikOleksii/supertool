import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { SaveRecipeAction } from '@supertool/features/src/recipe-form/api/create-save-recipe-action';
import { RecipeForm } from '@supertool/features/src/recipe-form/ui/RecipeForm';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { RecipesLayout } from './recipes-layout/RecipesLayout';

interface Props {
  saveRecipeAction: SaveRecipeAction;
}

export const RecipeNewScreen: FC<Props> = ({ saveRecipeAction }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipesSurface}.new`);

  return (
    <RecipesLayout>
      <Typography variant="title-l" tag="h1">
        {translate('title')}
      </Typography>
      <RecipeForm recipe={null} saveAction={saveRecipeAction} />
    </RecipesLayout>
  );
};
