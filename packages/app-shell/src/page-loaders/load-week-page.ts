import 'server-only';
import type { FoodDiaryApi } from '@supertool/core/src/ports/backend-api';
import { parseWeekSearchParams } from '@supertool/features/src/diary-week/model/parse-week-search-params';

import type { PageSearchParams } from './page-search-params';

import { getServerPorts } from '../composition/get-server-ports';
import { requireProfile } from '../guards/require-profile';

interface LoadWeekPageParams {
  locale: string;
  searchParams: PageSearchParams;
}

export interface WeekPageData {
  foodDiaryApi: FoodDiaryApi;
  date: string | undefined;
}

export const loadWeekPage = async ({
  locale,
  searchParams,
}: LoadWeekPageParams): Promise<WeekPageData> => {
  const { backendApi } = await getServerPorts();

  await requireProfile({ backendApi, locale });

  return {
    foodDiaryApi: backendApi.foodDiary,
    date: parseWeekSearchParams(searchParams),
  };
};
