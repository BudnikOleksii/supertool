import type {
  CategoryResponseDto,
  RecurringTransactionResponseDto,
} from '@supertool/core/src/api-contract/types.gen';

const TIMESTAMPS = {
  createdAt: '2025-02-03T00:00:00.000Z',
  updatedAt: '2025-02-03T00:00:00.000Z',
};

export const CATEGORY_LIST: CategoryResponseDto[] = [
  { id: 'rent', name: 'Rent', type: 'expense', parentId: null, monthlyLimit: null, ...TIMESTAMPS },
  {
    id: 'salary',
    name: 'Salary',
    type: 'income',
    parentId: null,
    monthlyLimit: null,
    ...TIMESTAMPS,
  },
];

export const RULE: RecurringTransactionResponseDto = {
  id: 'rule-1',
  type: 'expense',
  amount: '1234.56',
  currency: 'UAH',
  note: 'Flat',
  categoryId: 'rent',
  categoryName: 'Rent',
  categoryParentName: null,
  startDate: '2025-02-03',
  interval: 'week',
  step: 2,
  endDate: '2099-12-31',
  nextDate: '2099-01-05',
  status: 'paused',
  ...TIMESTAMPS,
};

export const RULE_VALUES = {
  type: 'expense',
  amount: '1234.56',
  currency: 'UAH',
  categoryId: 'rent',
  note: 'Flat',
  startDate: '2025-02-03',
  interval: 'week',
  step: '2',
  endDate: '2099-12-31',
};
