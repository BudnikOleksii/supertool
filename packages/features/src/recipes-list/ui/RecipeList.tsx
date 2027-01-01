import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { DEFAULT_PAGE_SIZE } from '@supertool/config/src/api-limits/pagination';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { RecipesApi } from '@supertool/core/src/ports/backend-api';
import { Link, redirect } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';

import type { RecipeListPlace } from '../model/recipe-list-place';

import { fetchRecipes } from '../api/fetch-recipes';
import { buildRecipeListQuery } from '../model/recipe-list-place';
import { RecipeListMessage } from './recipe-list/RecipeListMessage';
import { RecipePagination } from './recipe-list/RecipePagination';
import { RecipeRows } from './RecipeRows';

const EMPTY_COUNT = 0;

interface Props {
  recipesApi: RecipesApi;
  place: RecipeListPlace;
  locale: string;
}

const FirstRecipeLink: FC = () => {
  const translate = useTranslations(I18N_NAMESPACE.recipesList);

  return (
    <Button component={Link} href={ROUTES.recipesNew} variant="outline">
      {translate('addFirst')}
    </Button>
  );
};

export const RecipeList: FC<Props> = async ({ recipesApi, place, locale }) => {
  const result = await fetchRecipes(recipesApi, place.page, locale);

  if (result.status === 'error') {
    return <RecipeListMessage copyKey="error" />;
  }

  const { data: recipeList, meta } = result.recipes;

  if (meta.total === EMPTY_COUNT) {
    return (
      <RecipeListMessage copyKey="empty">
        <FirstRecipeLink />
      </RecipeListMessage>
    );
  }

  const lastPage = Math.ceil(meta.total / DEFAULT_PAGE_SIZE);

  if (place.page > lastPage) {
    return redirect({
      href: { pathname: ROUTES.recipes, query: buildRecipeListQuery({ page: lastPage }) },
      locale,
    });
  }

  return (
    <>
      <RecipeRows recipeList={recipeList} />
      <RecipePagination page={meta.page} limit={meta.limit} total={meta.total} />
    </>
  );
};
