import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import type {
  CreateTransactionDto,
  TransactionResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';
import { getCategoryLabel } from '@supertool/entities/src/category/model/get-category-label';
import type { ListPeriodFromAddress } from '@supertool/entities/src/period/model/list-period';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { TransactionFormValues } from '../model/transaction-form-schema';
import type { TransactionFormState } from '../model/transaction-form-state';

import { buildTransactionRequestBody } from '../model/build-transaction-request-body';
import { transactionFormSchema } from '../model/transaction-form-schema';
import { redirectToSavedTransaction } from './redirect-to-saved-transaction/redirect-to-saved-transaction';

export type AfterSave = 'openList' | 'stayInForm';

export interface CreateTransactionInput {
  values: TransactionFormValues;
  view: TransactionViewParams;
  listPeriod: ListPeriodFromAddress;
  locale: string;
  afterSave: AfterSave;
}

type CreatedRow =
  | { status: 'created'; transaction: TransactionResponseDto }
  | ReturnType<typeof toActionState>;

const createRow = async (
  transactionsApi: TransactionsApi,
  body: CreateTransactionDto,
): Promise<CreatedRow> => {
  try {
    return { status: 'created', transaction: await transactionsApi.create(body) };
  } catch (error) {
    return toActionState(error);
  }
};

const stayInForm = (transaction: TransactionResponseDto, locale: string): TransactionFormState => {
  revalidatePath(ROUTES.transactions);

  return {
    status: 'saved',
    transaction: {
      id: transaction.id,
      type: transaction.type,
      amountText: formatAmount(transaction.amount, transaction.currency, locale),
      categoryLabel: getCategoryLabel(transaction),
      date: transaction.date,
    },
  };
};

export const createCreateTransactionAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async ({
    values,
    view,
    listPeriod,
    locale,
    afterSave,
  }: CreateTransactionInput): Promise<TransactionFormState> => {
    const parsed = transactionFormSchema.safeParse(values);

    if (!parsed.success) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    const transactionsApi = backendApi.transactions;
    const result = await createRow(transactionsApi, buildTransactionRequestBody(parsed.data));

    if (result.status !== 'created') {
      return result;
    }

    if (afterSave === 'stayInForm') {
      return stayInForm(result.transaction, locale);
    }

    return redirectToSavedTransaction({
      transactionsApi,
      id: result.transaction.id,
      date: parsed.data.date,
      type: parsed.data.type,
      view,
      listPeriod,
      locale,
    });
  };

export type CreateTransactionAction = ReturnType<typeof createCreateTransactionAction>;
