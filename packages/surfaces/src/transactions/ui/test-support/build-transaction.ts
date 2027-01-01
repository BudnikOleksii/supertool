import type {
  CategoryResponseDto,
  TransactionResponseDto,
} from '@supertool/core/src/api-contract/types.gen';

const TIMESTAMP = '2025-02-03T00:00:00.000Z';

export const FOOD_CATEGORY: CategoryResponseDto = {
  id: 'food',
  name: 'Food',
  type: 'expense',
  parentId: null,
  monthlyLimit: null,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
};

export const buildTransaction = (
  override: Partial<TransactionResponseDto> = {},
): TransactionResponseDto => ({
  id: 'transaction-1',
  date: '2025-02-03',
  type: 'expense',
  amount: '1234.56',
  currency: 'UAH',
  note: 'Groceries',
  categoryId: FOOD_CATEGORY.id,
  categoryName: FOOD_CATEGORY.name,
  categoryParentName: null,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
  ...override,
});
