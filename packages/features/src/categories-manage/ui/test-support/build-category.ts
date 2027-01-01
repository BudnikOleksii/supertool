import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';

const TIMESTAMP = '2026-01-01T00:00:00.000Z';

export const buildCategory = (override: Partial<CategoryResponseDto>): CategoryResponseDto => ({
  id: 'id',
  name: 'Name',
  type: 'expense',
  parentId: null,
  monthlyLimit: null,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
  ...override,
});
