import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { loadRecipePage } from '@supertool/app-shell/src/page-loaders/load-recipe-page';
import { deleteRecipe } from '@supertool/app-shell/src/server-actions/recipe-delete';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { RecipeScreen } from '@supertool/surfaces/src/recipes/ui/RecipeScreen';

interface Props {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = preparePageMetadata(`${I18N_NAMESPACE.recipesSurface}.view.title`);

const RecipePage: FC<Props> = async (props) => {
  const [{ locale, id }, searchParams] = await Promise.all([props.params, props.searchParams]);

  setRequestLocale(locale);

  const { recipeResult, isSaved } = await loadRecipePage({ locale, id, searchParams });

  return (
    <RecipeScreen recipeResult={recipeResult} isSaved={isSaved} deleteRecipeAction={deleteRecipe} />
  );
};

export default RecipePage;
