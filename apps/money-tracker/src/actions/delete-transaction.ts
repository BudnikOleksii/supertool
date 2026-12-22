'use server';

import { createServerPorts } from '@supertool/app-shell/src/composition/create-server-ports';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import { redirectAfterTransactionDelete } from '../app/[locale]/transactions/utils/redirect-after-transaction-delete';

interface DeleteTransactionParams {
  id: string;
  period: string;
  page: number;
  locale: string;
  view: TransactionViewParams;
}

export const deleteTransaction = async ({
  id,
  period,
  page,
  locale,
  view,
}: DeleteTransactionParams): Promise<ActionState> => {
  const { backendApi } = await createServerPorts();

  try {
    await backendApi.transactions.remove(id);
  } catch (error) {
    return toActionState(error);
  }

  return redirectAfterTransactionDelete({
    transactionsApi: backendApi.transactions,
    period,
    page,
    locale,
    view,
  });
};
