import 'server-only';
import { revalidatePath } from 'next/cache';

import { DEFAULT_PAGE_SIZE, FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { DishesApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { buildListPlaceQuery } from '@supertool/entities/src/transaction/model/list-place';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

import type { DishListPlace } from '../model/parse-dishes-search-params';

import { fetchDishes } from './fetch-dishes';

const COUNT_PROBE_LIMIT = 1;

export interface DeleteDishInput {
  id: string;
  place: DishListPlace;
  locale: string;
}

const fetchNearestPage = async (
  dishesApi: DishesApi,
  { search, page }: DishListPlace,
  locale: string,
): Promise<number> => {
  const result = await fetchDishes(
    dishesApi,
    { search, page: FIRST_PAGE, limit: COUNT_PROBE_LIMIT },
    locale,
  );

  if (result.status === 'error') {
    return page;
  }

  const lastPage = Math.ceil(result.dishes.meta.total / DEFAULT_PAGE_SIZE);

  return Math.max(FIRST_PAGE, Math.min(page, lastPage));
};

export const createDeleteDishAction =
  ({ backendApi: { dishes } }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ id, place, locale }: DeleteDishInput): Promise<ActionState> => {
    try {
      await dishes.remove(id);
    } catch (error) {
      return toActionState(error);
    }

    revalidatePath(ROUTES.dishes);
    revalidatePath(ROUTES.recipes);

    const page = await fetchNearestPage(dishes, place, locale);

    if (page === place.page) {
      return { status: 'success' };
    }

    return redirect({
      href: { pathname: ROUTES.dishes, query: buildListPlaceQuery({ ...place, page }) },
      locale,
    });
  };

export type DeleteDishAction = ReturnType<typeof createDeleteDishAction>;
