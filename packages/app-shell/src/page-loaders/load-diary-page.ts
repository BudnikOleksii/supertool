import 'server-only';
import type { FoodDiaryApi } from '@supertool/core/src/ports/backend-api';
import { parseDiarySearchParams } from '@supertool/features/src/diary-manage/model/parse-diary-search-params';

import type { PageSearchParams } from './page-search-params';

import { getServerPorts } from '../composition/get-server-ports';
import { requireProfile } from '../guards/require-profile';

interface LoadDiaryPageParams {
  locale: string;
  searchParams: PageSearchParams;
}

export interface DiaryPageData {
  foodDiaryApi: FoodDiaryApi;
  date: string | undefined;
}

export const loadDiaryPage = async ({
  locale,
  searchParams,
}: LoadDiaryPageParams): Promise<DiaryPageData> => {
  const { backendApi } = await getServerPorts();

  await requireProfile({ backendApi, locale });

  return { foodDiaryApi: backendApi.foodDiary, date: parseDiarySearchParams(searchParams) };
};
