import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { loadRecipesPage } from '@supertool/app-shell/src/page-loaders/load-recipes-page';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { RecipesScreen } from '@supertool/surfaces/src/recipes/ui/RecipesScreen';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = preparePageMetadata(`${I18N_NAMESPACE.recipesSurface}.list.title`);

const RecipesPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  const { recipesApi, place, isDeleted } = await loadRecipesPage({
    locale,
    searchParams: await props.searchParams,
  });

  return (
    <RecipesScreen recipesApi={recipesApi} place={place} locale={locale} isDeleted={isDeleted} />
  );
};

export default RecipesPage;
