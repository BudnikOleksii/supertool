import type { DiaryEntryResponseDto } from '@supertool/core/src/api-contract/types.gen';

const TIMESTAMP = '2026-12-31T00:00:00.000Z';

export const buildEntry = (
  override: Partial<DiaryEntryResponseDto> = {},
): DiaryEntryResponseDto => ({
  id: 'entry-1',
  date: '2026-12-31',
  dishId: null,
  name: 'Apple',
  measure: null,
  caloriesPerMeasure: null,
  quantity: null,
  calories: 80,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
  ...override,
});

export const SOUP_ENTRY = buildEntry({
  id: 'soup',
  dishId: 'dish-1',
  name: 'Soup',
  measure: 'portion',
  caloriesPerMeasure: 250,
  quantity: 1.5,
  calories: 375,
});

export const RICE_ENTRY = buildEntry({
  id: 'rice',
  name: 'Rice',
  measure: 'hundredGrams',
  caloriesPerMeasure: 130,
  quantity: 150,
  calories: 195,
});
