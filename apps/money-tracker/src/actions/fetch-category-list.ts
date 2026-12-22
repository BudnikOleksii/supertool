import { cache } from 'react';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';

import { resolveReadFailure } from '../utils/resolve-read-failure';

export type FetchCategoryListResult =
  | { status: 'success'; categoryList: CategoryResponseDto[] }
  | { status: 'error' };

export const fetchCategoryList = cache(async (): Promise<FetchCategoryListResult> => {
  try {
    const { backendApi } = await getServerPorts();
    const categoryList = await backendApi.categories.findAll();

    return { status: 'success', categoryList };
  } catch (error) {
    return resolveReadFailure(error);
  }
});
