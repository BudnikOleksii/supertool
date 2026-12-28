import 'server-only';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';

import type { ManageRecurringTransactionInput } from '../model/manage-recurring-transaction-input';

import { changeStatus } from './change-status/change-status';

export const createPauseRecurringTransactionAction =
  ({ backendApi: { recurringTransactions } }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ id, ...place }: ManageRecurringTransactionInput): Promise<ActionState> =>
    changeStatus({
      recurringTransactionsApi: recurringTransactions,
      place,
      requestChange: async () => recurringTransactions.pause(id),
    });

export type PauseRecurringTransactionAction = ReturnType<
  typeof createPauseRecurringTransactionAction
>;
