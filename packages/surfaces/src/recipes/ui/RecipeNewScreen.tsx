import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { FetchDishChoiceResult } from '@supertool/entities/src/dish/api/fetch-dish-choice';
import type { AddProductAction } from '@supertool/features/src/recipe-form/api/create-add-product-action';
import type { SaveRecipeAction } from '@supertool/features/src/recipe-form/api/create-save-recipe-action';
import { findRecipeDish } from '@supertool/features/src/recipe-form/model/find-recipe-dish';
import { NewRecipeForm } from '@supertool/features/src/recipe-form/ui/NewRecipeForm';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { RecipesLayout } from './recipes-layout/RecipesLayout';

interface Props {
  dishId: string | null;
  dishChoice: FetchDishChoiceResult;
  saveRecipeAction: SaveRecipeAction;
  addProductAction: AddProductAction;
}

export const RecipeNewScreen: FC<Props> = ({
  dishId,
  dishChoice,
  saveRecipeAction,
  addProductAction,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipesSurface}.new`);
  const dishList = dishChoice.status === 'success' ? dishChoice.dishList : null;

  return (
    <RecipesLayout>
      <Typography variant="title-l" tag="h1">
        {translate('title')}
      </Typography>
      <NewRecipeForm
        key={dishId}
        recipeDish={findRecipeDish({ dishId, dishList })}
        dishList={dishList}
        saveAction={saveRecipeAction}
        addProductAction={addProductAction}
      />
    </RecipesLayout>
  );
};
