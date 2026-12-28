import 'server-only';
import type {
  CreateRecurringTransactionDto,
  RecurringTransactionResponseDto,
  RecurringTransactionStatus,
} from '@supertool/core/src/api-contract/types.gen';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';

import type { RecurringTransactionFormValues } from '../../model/recurring-transaction-form-schema';
import type { RecurringTransactionFormState } from '../../model/recurring-transaction-form-state';

import { buildRecurringTransactionRequestBody } from '../../model/build-recurring-transaction-request-body';
import { recurringTransactionFormSchema } from '../../model/recurring-transaction-form-schema';
import { redirectToSavedRecurringTransaction } from '../redirect-to-saved-recurring-transaction/redirect-to-saved-recurring-transaction';
import { toRecurringTransactionFormState } from '../to-recurring-transaction-form-state/to-recurring-transaction-form-state';

type SaveRule = (body: CreateRecurringTransactionDto) => Promise<RecurringTransactionResponseDto>;

type SaveResult =
  | { status: 'saved'; savedRule: RecurringTransactionResponseDto }
  | ReturnType<typeof toRecurringTransactionFormState>;

interface SaveRecurringTransactionParams {
  recurringTransactionsApi: RecurringTransactionsApi;
  values: RecurringTransactionFormValues;
  status?: RecurringTransactionStatus | undefined;
  locale: string;
  saveRule: SaveRule;
}

const requestSave = async (
  saveRule: SaveRule,
  body: CreateRecurringTransactionDto,
): Promise<SaveResult> => {
  try {
    return { status: 'saved', savedRule: await saveRule(body) };
  } catch (error) {
    return toRecurringTransactionFormState(error);
  }
};

export const saveRecurringTransaction = async ({
  values,
  saveRule,
  ...place
}: SaveRecurringTransactionParams): Promise<RecurringTransactionFormState> => {
  const parsed = recurringTransactionFormSchema.safeParse(values);

  if (!parsed.success) {
    return { status: 'error', code: ErrorCode.ValidationError };
  }

  const result = await requestSave(saveRule, buildRecurringTransactionRequestBody(parsed.data));

  if (result.status !== 'saved') {
    return result;
  }

  return redirectToSavedRecurringTransaction({ ...place, savedRule: result.savedRule });
};
