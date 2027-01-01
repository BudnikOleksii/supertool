import 'server-only';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import type { ListPeriodFromAddress } from '@supertool/entities/src/period/model/list-period';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { TransactionFormValues } from '../model/transaction-form-schema';

import { buildTransactionRequestBody } from '../model/build-transaction-request-body';
import { transactionFormSchema } from '../model/transaction-form-schema';
import { redirectToSavedTransaction } from './redirect-to-saved-transaction/redirect-to-saved-transaction';

export interface UpdateTransactionInput {
  id: string;
  values: TransactionFormValues;
  view: TransactionViewParams;
  listPeriod: ListPeriodFromAddress;
  locale: string;
}

export const createUpdateTransactionAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async ({
    id,
    values,
    view,
    listPeriod,
    locale,
  }: UpdateTransactionInput): Promise<ActionState> => {
    const parsed = transactionFormSchema.safeParse(values);

    if (!parsed.success) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    const transactionsApi = backendApi.transactions;
    const { date, type } = parsed.data;

    try {
      await transactionsApi.update(id, buildTransactionRequestBody(parsed.data));
    } catch (error) {
      return toActionState(error);
    }

    return redirectToSavedTransaction({
      transactionsApi,
      id,
      date,
      type,
      view,
      listPeriod,
      locale,
    });
  };

export type UpdateTransactionAction = ReturnType<typeof createUpdateTransactionAction>;
