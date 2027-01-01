import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { requireProfile } from '@supertool/app-shell/src/guards/require-profile';
import { createRecipe } from '@supertool/app-shell/src/server-actions/recipe-form';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { RecipeNewScreen } from '@supertool/surfaces/src/recipes/ui/RecipeNewScreen';

interface Props {
  params: Promise<{ locale: string }>;
}

export const generateMetadata = preparePageMetadata(`${I18N_NAMESPACE.recipesSurface}.new.title`);

const NewRecipePage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  const { backendApi } = await getServerPorts();
  await requireProfile({ backendApi, locale });

  return <RecipeNewScreen createRecipeAction={createRecipe} />;
};

export default NewRecipePage;
