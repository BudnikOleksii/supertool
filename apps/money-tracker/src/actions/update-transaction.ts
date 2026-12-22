'use server';

import { createServerPorts } from '@supertool/app-shell/src/composition/create-server-ports';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { TransactionFormValues } from '../app/[locale]/transactions/constants/transaction-form-schema';

import { transactionFormSchema } from '../app/[locale]/transactions/constants/transaction-form-schema';
import { buildTransactionRequestBody } from '../app/[locale]/transactions/utils/build-transaction-request-body';
import { redirectToTransactionMonth } from '../app/[locale]/transactions/utils/redirect-to-transaction-month';

export const updateTransaction = async (
  id: string,
  values: TransactionFormValues,
  locale: string,
): Promise<ActionState> => {
  const parsed = transactionFormSchema.safeParse(values);

  if (!parsed.success) {
    return { status: 'error', code: ErrorCode.ValidationError };
  }

  const { backendApi } = await createServerPorts();

  try {
    await backendApi.transactions.update(id, buildTransactionRequestBody(parsed.data));
  } catch (error) {
    return toActionState(error);
  }

  return redirectToTransactionMonth({
    transactionsApi: backendApi.transactions,
    date: parsed.data.date,
    locale,
  });
};
