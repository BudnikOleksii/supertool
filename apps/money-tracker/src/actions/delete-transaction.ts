'use server';

import { createServerPorts } from '@supertool/app-shell/src/composition/create-server-ports';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { TransactionViewParams } from '../app/[locale]/transactions/utils/build-transactions-redirect-query';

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
  try {
    const { backendApi } = await createServerPorts();

    await backendApi.transactions.remove(id);
  } catch (error) {
    return toActionState(error);
  }

  return redirectAfterTransactionDelete({ period, page, locale, view });
};
