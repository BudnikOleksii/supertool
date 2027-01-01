import 'server-only';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { FetchCategoryListResult } from '@supertool/entities/src/category/api/fetch-category-list';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

import { getServerPorts } from '../composition/get-server-ports';
import { requireOnboardedProfile } from '../guards/require-onboarded-profile';

interface LoadCategoryEditPageParams {
  locale: string;
  id: string;
}

export interface CategoryEditPageData {
  category: CategoryResponseDto | undefined;
  categoryListResult: FetchCategoryListResult;
  defaultCurrency: string | null;
}

export const loadCategoryEditPage = async ({
  locale,
  id,
}: LoadCategoryEditPageParams): Promise<CategoryEditPageData> => {
  const { backendApi } = await getServerPorts();
  const profile = await requireOnboardedProfile({ backendApi, locale });

  const categoryListResult = await fetchCategoryList(backendApi.categories, locale);
  const category =
    categoryListResult.status === 'success'
      ? categoryListResult.categoryList.find((candidate) => candidate.id === id)
      : undefined;

  if (categoryListResult.status === 'success' && !category) {
    return redirect({ href: ROUTES.categories, locale });
  }

  return { category, categoryListResult, defaultCurrency: profile.defaultCurrency ?? null };
};
