import type { FC } from 'react';

import { DEFAULT_PAGE_SIZE } from '@supertool/config/src/api-limits/pagination';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { DishesApi } from '@supertool/core/src/ports/backend-api';
import { buildListPlaceQuery } from '@supertool/entities/src/transaction/model/list-place';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

import type { DeleteDishAction } from '../api/create-delete-dish-action';
import type { DishListPlace } from '../model/parse-dishes-search-params';

import { fetchDishes } from '../api/fetch-dishes';
import { AddDishButton } from './AddDishButton';
import { DishListMessage } from './dish-list/DishListMessage';
import { DishPagination } from './dish-list/DishPagination';
import { DishRows } from './DishRows';

const EMPTY_COUNT = 0;

interface Props {
  dishesApi: DishesApi;
  place: DishListPlace;
  locale: string;
  deleteAction: DeleteDishAction;
}

export const DishList: FC<Props> = async ({ dishesApi, place, locale, deleteAction }) => {
  const result = await fetchDishes(dishesApi, { ...place, limit: DEFAULT_PAGE_SIZE }, locale);

  if (result.status === 'error') {
    return <DishListMessage copyKey="error" />;
  }

  const { data: dishList, meta } = result.dishes;

  if (meta.total === EMPTY_COUNT) {
    return place.search === undefined ? (
      <DishListMessage copyKey="empty">
        <AddDishButton isFirst />
      </DishListMessage>
    ) : (
      <DishListMessage copyKey="noMatches" />
    );
  }

  const lastPage = Math.ceil(meta.total / DEFAULT_PAGE_SIZE);

  if (place.page > lastPage) {
    return redirect({
      href: { pathname: ROUTES.dishes, query: buildListPlaceQuery({ ...place, page: lastPage }) },
      locale,
    });
  }

  return (
    <>
      <DishRows dishList={dishList} place={place} deleteAction={deleteAction} />
      <DishPagination
        search={place.search}
        page={meta.page}
        limit={meta.limit}
        total={meta.total}
      />
    </>
  );
};
