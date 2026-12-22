import { cookies } from 'next/headers';
import { cache } from 'react';

import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { createServerApiClient } from '@supertool/next-shared/src/client/create-server-api-client';
import { TransactionCategoriesApiService } from '@supertool/shared/generated/sdk.gen';

export const fetchCategoryList = cache(async (): Promise<CategoryResponseDto[]> => {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore.toString();
  const { data } = await TransactionCategoriesApiService.transactionCategoriesFindAll({
    client: createServerApiClient({ cookieHeader }),
  });

  return data ?? [];
});
