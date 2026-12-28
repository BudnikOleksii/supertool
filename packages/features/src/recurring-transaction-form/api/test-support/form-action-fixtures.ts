import 'server-only';
import type { RecurringTransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';

import type { RecurringTransactionFormValues } from '../../model/recurring-transaction-form-schema';

const TIMESTAMP = '2025-02-03T00:00:00.000Z';

export const VALUES: RecurringTransactionFormValues = {
  type: 'expense',
  amount: '1234.5',
  currency: 'UAH',
  categoryId: 'category-1',
  note: '',
  startDate: '2025-02-03',
  interval: 'month',
  step: '2',
  endDate: '',
};

export const REQUEST_BODY = {
  type: 'expense',
  amount: '1234.50',
  currency: 'UAH',
  categoryId: 'category-1',
  startDate: '2025-02-03',
  interval: 'month',
  step: 2,
};

export const buildRule = (
  override: Partial<RecurringTransactionResponseDto> = {},
): RecurringTransactionResponseDto => ({
  id: 'rule-1',
  type: 'expense',
  amount: '1234.50',
  currency: 'UAH',
  note: '',
  categoryId: 'category-1',
  categoryName: 'Rent',
  categoryParentName: null,
  startDate: '2025-02-03',
  interval: 'month',
  step: 2,
  endDate: null,
  nextDate: '2099-02-03',
  status: 'active',
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
  ...override,
});
