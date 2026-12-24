import 'server-only';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import { redirectAfterTransactionDelete } from './create-delete-transaction-action/redirect-after-transaction-delete';

export interface DeleteTransactionInput {
  id: string;
  period: string;
  page: number;
  locale: string;
  view: TransactionViewParams;
}

export const createDeleteTransactionAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ id, ...listParams }: DeleteTransactionInput): Promise<ActionState> => {
    try {
      await backendApi.transactions.remove(id);
    } catch (error) {
      return toActionState(error);
    }

    return redirectAfterTransactionDelete({
      transactionsApi: backendApi.transactions,
      ...listParams,
    });
  };

export type DeleteTransactionAction = ReturnType<typeof createDeleteTransactionAction>;
