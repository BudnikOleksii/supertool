import 'server-only';
import type { FetchCategoryListResult } from '@supertool/entities/src/category/api/fetch-category-list';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';

import { getServerPorts } from '../composition/get-server-ports';
import { requireOnboardedProfile } from '../guards/require-onboarded-profile';

interface LoadCategoryNewPageParams {
  locale: string;
}

export interface CategoryNewPageData {
  categoryListResult: FetchCategoryListResult;
  defaultCurrency: string | null;
}

export const loadCategoryNewPage = async ({
  locale,
}: LoadCategoryNewPageParams): Promise<CategoryNewPageData> => {
  const { backendApi } = await getServerPorts();
  const profile = await requireOnboardedProfile({ backendApi, locale });

  const categoryListResult = await fetchCategoryList(backendApi.categories, locale);

  return { categoryListResult, defaultCurrency: profile.defaultCurrency ?? null };
};
