import 'server-only';
import type { CreateTransactionDto } from '@supertool/core/src/api-contract/types.gen';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import type { ListPeriodFromAddress } from '@supertool/entities/src/period/model/list-period';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { TransactionFormValues } from '../model/transaction-form-schema';

import { buildTransactionRequestBody } from '../model/build-transaction-request-body';
import { transactionFormSchema } from '../model/transaction-form-schema';
import { redirectToSavedTransaction } from './redirect-to-saved-transaction/redirect-to-saved-transaction';

export interface CreateTransactionInput {
  values: TransactionFormValues;
  view: TransactionViewParams;
  listPeriod: ListPeriodFromAddress;
  locale: string;
}

type CreatedRow = { status: 'created'; id: string } | ReturnType<typeof toActionState>;

const createRow = async (
  transactionsApi: TransactionsApi,
  body: CreateTransactionDto,
): Promise<CreatedRow> => {
  try {
    const { id } = await transactionsApi.create(body);

    return { status: 'created', id };
  } catch (error) {
    return toActionState(error);
  }
};

export const createCreateTransactionAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ values, view, listPeriod, locale }: CreateTransactionInput): Promise<ActionState> => {
    const parsed = transactionFormSchema.safeParse(values);

    if (!parsed.success) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    const transactionsApi = backendApi.transactions;
    const result = await createRow(transactionsApi, buildTransactionRequestBody(parsed.data));

    if (result.status !== 'created') {
      return result;
    }

    return redirectToSavedTransaction({
      transactionsApi,
      id: result.id,
      date: parsed.data.date,
      type: parsed.data.type,
      view,
      listPeriod,
      locale,
    });
  };

export type CreateTransactionAction = ReturnType<typeof createCreateTransactionAction>;
