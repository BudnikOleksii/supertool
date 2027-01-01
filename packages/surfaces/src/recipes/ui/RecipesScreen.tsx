import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { Suspense } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { RecipesApi } from '@supertool/core/src/ports/backend-api';
import type { RecipeListPlace } from '@supertool/features/src/recipes-list/model/recipe-list-place';
import { RecipeList } from '@supertool/features/src/recipes-list/ui/RecipeList';
import { RecipeListSkeleton } from '@supertool/features/src/recipes-list/ui/RecipeListSkeleton';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { RecipesLayout } from './recipes-layout/RecipesLayout';
import styles from './RecipesScreen.module.scss';

interface Props {
  recipesApi: RecipesApi;
  place: RecipeListPlace;
  locale: string;
}

const listFallback = <RecipeListSkeleton />;

export const RecipesScreen: FC<Props> = ({ recipesApi, place, locale }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipesSurface}.list`);

  return (
    <RecipesLayout>
      <header className={styles.header}>
        <Typography variant="title-l" tag="h1">
          {translate('title')}
        </Typography>
        <Button component={Link} href={ROUTES.recipesNew}>
          {translate('add')}
        </Button>
      </header>
      <Suspense key={place.page} fallback={listFallback}>
        <RecipeList recipesApi={recipesApi} place={place} locale={locale} />
      </Suspense>
    </RecipesLayout>
  );
};
