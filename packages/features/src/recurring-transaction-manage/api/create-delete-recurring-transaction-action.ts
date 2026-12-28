import 'server-only';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { ManageRecurringTransactionInput } from '../model/manage-recurring-transaction-input';

import { showListAfterChange } from './show-list-after-change/show-list-after-change';

export const createDeleteRecurringTransactionAction =
  ({ backendApi: { recurringTransactions } }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ id, ...place }: ManageRecurringTransactionInput): Promise<ActionState> => {
    try {
      await recurringTransactions.remove(id);
    } catch (error) {
      return toActionState(error);
    }

    return showListAfterChange({
      recurringTransactionsApi: recurringTransactions,
      place,
      changedRule: null,
    });
  };

export type DeleteRecurringTransactionAction = ReturnType<
  typeof createDeleteRecurringTransactionAction
>;
