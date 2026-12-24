import 'server-only';
import { cache } from 'react';

import type { TransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { toReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';

export type FetchTransactionResult =
  | { status: 'success'; transaction: TransactionResponseDto }
  | { status: 'notFound' }
  | { status: 'error' };

export const fetchTransaction = cache(
  async (
    transactionsApi: TransactionsApi,
    id: string,
    locale: string,
  ): Promise<FetchTransactionResult> => {
    try {
      const transaction = await transactionsApi.findOne(id);

      return { status: 'success', transaction };
    } catch (error) {
      if (error instanceof AppError && error.code === ErrorCode.NotFound) {
        return { status: 'notFound' };
      }

      return toReadFailure(error, locale);
    }
  },
);
