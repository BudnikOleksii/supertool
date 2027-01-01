import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { getRecipeEditPath } from '@supertool/config/src/routes/routes';
import type { DeleteRecipeAction } from '@supertool/features/src/recipe-delete/api/create-delete-recipe-action';
import { DeleteRecipeButton } from '@supertool/features/src/recipe-delete/ui/DeleteRecipeButton';
import type { FetchRecipeResult } from '@supertool/features/src/recipe-view/api/fetch-recipe';
import { RecipeSavedNotice } from '@supertool/features/src/recipe-view/ui/RecipeSavedNotice';
import { RecipeView } from '@supertool/features/src/recipe-view/ui/RecipeView';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';

import { RecipeMessage } from './recipe-message/RecipeMessage';
import { RecipesLayout } from './recipes-layout/RecipesLayout';
import styles from './RecipeScreen.module.scss';

interface Props {
  recipeResult: Exclude<FetchRecipeResult, { status: 'notFound' }>;
  isSaved: boolean;
  deleteRecipeAction: DeleteRecipeAction;
}

export const RecipeScreen: FC<Props> = ({ recipeResult, isSaved, deleteRecipeAction }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipesSurface}.view`);

  if (recipeResult.status === 'error') {
    return <RecipeMessage copyKey="error" />;
  }

  const { recipe } = recipeResult;

  return (
    <RecipesLayout>
      {isSaved && <RecipeSavedNotice />}
      <RecipeView
        recipe={recipe}
        renderActions={() => (
          <div className={styles.actions}>
            <Button component={Link} href={getRecipeEditPath(recipe.id)} variant="outline">
              {translate('edit')}
            </Button>
            <DeleteRecipeButton
              recipe={{ id: recipe.id, name: recipe.name }}
              deleteAction={deleteRecipeAction}
            />
          </div>
        )}
      />
    </RecipesLayout>
  );
};
