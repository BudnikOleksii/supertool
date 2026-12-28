import 'server-only';
import { cache } from 'react';

import type { RecurringTransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import { toReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';

export type FetchRecurringTransactionResult =
  | { status: 'success'; recurringTransaction: RecurringTransactionResponseDto }
  | { status: 'notFound' }
  | { status: 'error' };

export const fetchRecurringTransaction = cache(
  async (
    recurringTransactionsApi: RecurringTransactionsApi,
    id: string,
    locale: string,
  ): Promise<FetchRecurringTransactionResult> => {
    try {
      const recurringTransaction = await recurringTransactionsApi.findOne(id);

      return { status: 'success', recurringTransaction };
    } catch (error) {
      if (error instanceof AppError && error.code === ErrorCode.NotFound) {
        return { status: 'notFound' };
      }

      return toReadFailure(error, locale);
    }
  },
);
