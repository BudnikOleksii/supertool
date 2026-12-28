import type { CreateRecurringTransactionDto } from '@supertool/core/src/api-contract/types.gen';

import type { RecurringTransactionFormValues } from './recurring-transaction-form-schema';

export const buildRecurringTransactionRequestBody = ({
  note,
  step,
  endDate,
  ...values
}: RecurringTransactionFormValues): CreateRecurringTransactionDto => ({
  ...values,
  step: Number(step),
  ...(note === '' ? {} : { note }),
  ...(endDate === '' ? {} : { endDate }),
});
