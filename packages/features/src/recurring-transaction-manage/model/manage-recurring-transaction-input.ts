import type { RecurringTransactionStatus } from '@supertool/core/src/api-contract/types.gen';

export interface RecurringTransactionListPlace {
  status?: RecurringTransactionStatus | undefined;
  page: number;
  locale: string;
}

export interface ManageRecurringTransactionInput extends RecurringTransactionListPlace {
  id: string;
}
