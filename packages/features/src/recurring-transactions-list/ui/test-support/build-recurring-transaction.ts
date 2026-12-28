import type { RecurringTransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';

const TIMESTAMP = '2025-02-03T00:00:00.000Z';

export const buildRecurringTransaction = (
  override: Partial<RecurringTransactionResponseDto> = {},
): RecurringTransactionResponseDto => ({
  id: 'rule-1',
  type: 'expense',
  amount: '1234.56',
  currency: 'USD',
  note: 'Flat in the centre',
  categoryId: 'category-1',
  categoryName: 'Rent',
  categoryParentName: 'Housing',
  startDate: '2099-01-05',
  interval: 'week',
  step: 2,
  endDate: '2099-12-31',
  nextDate: '2099-01-19',
  status: 'active',
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
  ...override,
});
