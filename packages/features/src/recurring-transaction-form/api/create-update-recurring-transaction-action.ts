import 'server-only';
import type { RecurringTransactionStatus } from '@supertool/core/src/api-contract/types.gen';
import type { ServerPorts } from '@supertool/core/src/ports/registry';

import type { RecurringTransactionFormValues } from '../model/recurring-transaction-form-schema';
import type { RecurringTransactionFormState } from '../model/recurring-transaction-form-state';

import { saveRecurringTransaction } from './save-recurring-transaction/save-recurring-transaction';

export interface UpdateRecurringTransactionInput {
  id: string;
  values: RecurringTransactionFormValues;
  status: RecurringTransactionStatus | undefined;
  locale: string;
}

export const createUpdateRecurringTransactionAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async ({
    id,
    values,
    status,
    locale,
  }: UpdateRecurringTransactionInput): Promise<RecurringTransactionFormState> =>
    saveRecurringTransaction({
      recurringTransactionsApi: backendApi.recurringTransactions,
      values,
      status,
      locale,
      saveRule: async (body) => backendApi.recurringTransactions.update(id, body),
    });

export type UpdateRecurringTransactionAction = ReturnType<
  typeof createUpdateRecurringTransactionAction
>;
