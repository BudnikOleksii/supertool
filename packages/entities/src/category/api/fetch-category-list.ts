import 'server-only';
import { cache } from 'react';

import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { CategoriesApi } from '@supertool/core/src/ports/backend-api';
import { toReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';

export type FetchCategoryListResult =
  | { status: 'success'; categoryList: CategoryResponseDto[] }
  | { status: 'error' };

export const fetchCategoryList = cache(
  async (categoriesApi: CategoriesApi, locale: string): Promise<FetchCategoryListResult> => {
    try {
      return { status: 'success', categoryList: await categoriesApi.findAll() };
    } catch (error) {
      return toReadFailure(error, locale);
    }
  },
);
