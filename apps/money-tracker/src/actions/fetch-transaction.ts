import { cache } from 'react';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { resolveReadFailure } from '@supertool/app-shell/src/guards/resolve-read-failure';
import type { TransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

export type FetchTransactionResult =
  | { status: 'success'; transaction: TransactionResponseDto }
  | { status: 'notFound' }
  | { status: 'error' };

export const fetchTransaction = cache(async (id: string): Promise<FetchTransactionResult> => {
  try {
    const { backendApi } = await getServerPorts();
    const transaction = await backendApi.transactions.findOne(id);

    return { status: 'success', transaction };
  } catch (error) {
    if (error instanceof AppError && error.code === ErrorCode.NotFound) {
      return { status: 'notFound' };
    }

    return resolveReadFailure(error);
  }
});
