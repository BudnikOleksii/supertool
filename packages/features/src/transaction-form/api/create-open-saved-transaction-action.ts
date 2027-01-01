import 'server-only';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import type { ListPeriodFromAddress } from '@supertool/entities/src/period/model/list-period';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';

import type { SavedTransaction } from '../model/transaction-form-state';

import { redirectToSavedTransaction } from './redirect-to-saved-transaction/redirect-to-saved-transaction';

export interface OpenSavedTransactionInput {
  transaction: Pick<SavedTransaction, 'id' | 'date' | 'type'>;
  view: TransactionViewParams;
  listPeriod: ListPeriodFromAddress;
  locale: string;
}

export const createOpenSavedTransactionAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ transaction, view, listPeriod, locale }: OpenSavedTransactionInput): Promise<never> =>
    redirectToSavedTransaction({
      transactionsApi: backendApi.transactions,
      id: transaction.id,
      date: transaction.date,
      type: transaction.type,
      view,
      listPeriod,
      locale,
    });

export type OpenSavedTransactionAction = ReturnType<typeof createOpenSavedTransactionAction>;
