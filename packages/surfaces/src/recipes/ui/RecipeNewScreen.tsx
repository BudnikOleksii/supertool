import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { CreateRecipeAction } from '@supertool/features/src/recipe-form/api/create-create-recipe-action';
import { RecipeForm } from '@supertool/features/src/recipe-form/ui/RecipeForm';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { RecipesLayout } from './recipes-layout/RecipesLayout';

interface Props {
  createRecipeAction: CreateRecipeAction;
}

export const RecipeNewScreen: FC<Props> = ({ createRecipeAction }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipesSurface}.new`);

  return (
    <RecipesLayout>
      <Typography variant="title-l" tag="h1">
        {translate('title')}
      </Typography>
      <RecipeForm createAction={createRecipeAction} />
    </RecipesLayout>
  );
};
