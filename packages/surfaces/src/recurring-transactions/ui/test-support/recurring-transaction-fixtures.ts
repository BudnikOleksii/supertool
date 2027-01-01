import type {
  CategoryResponseDto,
  RecurringTransactionResponseDto,
} from '@supertool/core/src/api-contract/types.gen';

const TIMESTAMPS = {
  createdAt: '2025-02-03T00:00:00.000Z',
  updatedAt: '2025-02-03T00:00:00.000Z',
};

export const RENT_CATEGORY: CategoryResponseDto = {
  id: 'rent',
  name: 'Rent',
  type: 'expense',
  parentId: null,
  monthlyLimit: null,
  ...TIMESTAMPS,
};

export const RULE: RecurringTransactionResponseDto = {
  id: 'rule-1',
  type: 'expense',
  amount: '1234.56',
  currency: 'UAH',
  note: '',
  categoryId: RENT_CATEGORY.id,
  categoryName: RENT_CATEGORY.name,
  categoryParentName: null,
  startDate: '2025-02-03',
  interval: 'month',
  step: 1,
  endDate: null,
  nextDate: null,
  status: 'paused',
  ...TIMESTAMPS,
};
