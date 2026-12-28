import 'server-only';
import type { ServerPorts } from '@supertool/core/src/ports/registry';

import type { RecurringTransactionFormValues } from '../model/recurring-transaction-form-schema';
import type { RecurringTransactionFormState } from '../model/recurring-transaction-form-state';

import { saveRecurringTransaction } from './save-recurring-transaction/save-recurring-transaction';

export interface CreateRecurringTransactionInput {
  values: RecurringTransactionFormValues;
  locale: string;
}

export const createCreateRecurringTransactionAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async ({
    values,
    locale,
  }: CreateRecurringTransactionInput): Promise<RecurringTransactionFormState> =>
    saveRecurringTransaction({
      recurringTransactionsApi: backendApi.recurringTransactions,
      values,
      locale,
      saveRule: async (body) => backendApi.recurringTransactions.create(body),
    });

export type CreateRecurringTransactionAction = ReturnType<
  typeof createCreateRecurringTransactionAction
>;
