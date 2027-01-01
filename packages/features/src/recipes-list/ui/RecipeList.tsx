import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { DEFAULT_PAGE_SIZE } from '@supertool/config/src/api-limits/pagination';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { RecipesApi } from '@supertool/core/src/ports/backend-api';
import { buildListPlaceQuery } from '@supertool/entities/src/transaction/model/list-place';
import { Link, redirect } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';

import type { RecipeListPlace } from '../model/parse-recipes-search-params';

import { fetchRecipes } from '../api/fetch-recipes';
import { RecipeListMessage } from './recipe-list/RecipeListMessage';
import { RecipePagination } from './recipe-list/RecipePagination';
import { RecipeRows } from './RecipeRows';

const EMPTY_COUNT = 0;

interface Props {
  recipesApi: RecipesApi;
  place: RecipeListPlace;
  locale: string;
}

const EmptyRecipeList: FC<Pick<RecipeListPlace, 'search'>> = ({ search }) => {
  const translate = useTranslations(I18N_NAMESPACE.recipesList);

  if (search !== undefined) {
    return <RecipeListMessage copyKey="noMatches" />;
  }

  return (
    <RecipeListMessage copyKey="empty">
      <Button component={Link} href={ROUTES.recipesNew} variant="outline">
        {translate('addFirst')}
      </Button>
    </RecipeListMessage>
  );
};

export const RecipeList: FC<Props> = async ({ recipesApi, place, locale }) => {
  const result = await fetchRecipes(recipesApi, place, locale);

  if (result.status === 'error') {
    return <RecipeListMessage copyKey="error" />;
  }

  const { data: recipeList, meta } = result.recipes;

  if (meta.total === EMPTY_COUNT) {
    return <EmptyRecipeList search={place.search} />;
  }

  const lastPage = Math.ceil(meta.total / DEFAULT_PAGE_SIZE);

  if (place.page > lastPage) {
    return redirect({
      href: { pathname: ROUTES.recipes, query: buildListPlaceQuery({ ...place, page: lastPage }) },
      locale,
    });
  }

  return (
    <>
      <RecipeRows recipeList={recipeList} />
      <RecipePagination
        search={place.search}
        page={meta.page}
        limit={meta.limit}
        total={meta.total}
      />
    </>
  );
};
