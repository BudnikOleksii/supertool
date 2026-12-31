import 'server-only';
import { RECURRING_TRANSACTION_REFUSAL_REASON } from '@supertool/config/src/api-limits/recurring-transaction';
import { parseRefusalReason } from '@supertool/core/src/app-error/parse-refusal-reason';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { RecurringTransactionFormState } from '../../model/recurring-transaction-form-state';

const REFUSAL_REASON_LIST = Object.values(RECURRING_TRANSACTION_REFUSAL_REASON);

export const toRecurringTransactionFormState = (
  error: unknown,
): Extract<RecurringTransactionFormState, { status: 'error' }> => {
  const reason = parseRefusalReason(error, REFUSAL_REASON_LIST);

  return reason === undefined ? toActionState(error) : { status: 'error', code: reason };
};
