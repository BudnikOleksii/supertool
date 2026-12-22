import { cookies } from 'next/headers';
import { cache } from 'react';

import type { TransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { createServerApiClient } from '@supertool/next-shared/src/client/create-server-api-client';
import { TransactionsApiService } from '@supertool/shared/generated/sdk.gen';

export const fetchTransaction = cache(
  async (id: string): Promise<TransactionResponseDto | null> => {
    const cookieStore = await cookies();
    const cookieHeader = cookieStore.toString();

    const { data } = await TransactionsApiService.transactionsFindOne({
      client: createServerApiClient({ cookieHeader }),
      path: { id },
    });

    return data ?? null;
  },
);
