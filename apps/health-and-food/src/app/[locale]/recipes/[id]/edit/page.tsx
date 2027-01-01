import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { loadRecipeEditPage } from '@supertool/app-shell/src/page-loaders/load-recipe-form-page';
import { addProduct, saveRecipe } from '@supertool/app-shell/src/server-actions/recipe-form';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { RecipeEditScreen } from '@supertool/surfaces/src/recipes/ui/RecipeEditScreen';

interface Props {
  params: Promise<{ locale: string; id: string }>;
}

export const generateMetadata = preparePageMetadata(`${I18N_NAMESPACE.recipesSurface}.edit.title`);

const EditRecipePage: FC<Props> = async (props) => {
  const { locale, id } = await props.params;

  setRequestLocale(locale);

  const { recipeResult, dishChoice } = await loadRecipeEditPage({ locale, id });

  return (
    <RecipeEditScreen
      recipeResult={recipeResult}
      dishChoice={dishChoice}
      saveRecipeAction={saveRecipe}
      addProductAction={addProduct}
    />
  );
};

export default EditRecipePage;
