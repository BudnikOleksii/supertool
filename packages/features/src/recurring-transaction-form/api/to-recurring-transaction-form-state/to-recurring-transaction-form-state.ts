import 'server-only';
import type { RecurringTransactionRefusalReason } from '@supertool/config/src/api-limits/recurring-transaction';
import { RECURRING_TRANSACTION_REFUSAL_REASON } from '@supertool/config/src/api-limits/recurring-transaction';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { RecurringTransactionFormState } from '../../model/recurring-transaction-form-state';

const REFUSAL_REASON_LIST = Object.values(RECURRING_TRANSACTION_REFUSAL_REASON);

const parseRefusalReason = (error: unknown): RecurringTransactionRefusalReason | undefined => {
  if (!(error instanceof AppError)) {
    return undefined;
  }

  const { details } = error;

  if (typeof details !== 'object' || details === null || !('reason' in details)) {
    return undefined;
  }

  return REFUSAL_REASON_LIST.find((reason) => reason === details.reason);
};

export const toRecurringTransactionFormState = (
  error: unknown,
): Extract<RecurringTransactionFormState, { status: 'error' }> => {
  const reason = parseRefusalReason(error);

  return reason === undefined ? toActionState(error) : { status: 'error', code: reason };
};
