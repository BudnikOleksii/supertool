import { describe, expect, it, vi } from 'vitest';

import type { SeedSourceRecord } from './seed.types';

import { buildImportKeyList, buildLegacyImportKey } from './build-import-key';
import { findKeyParentName } from './find-key-parent-name';

vi.mock('@supertool/config/src/api-limits/transaction-import', () => ({
  TRANSACTION_IMPORT_MAX_ROWS: 10,
}));

const PARENT_NAME_LIST = ['Food', 'Home', 'Transport'];
const LAST_LEGACY_ROW_INDEX = 2999;
const FIRST_INDEX_WITHOUT_LEGACY_KEY = 3000;

const FOOD_RECORD: SeedSourceRecord = {
  Date: '03/01/2025 10:00:00',
  Category: 'Food',
  Subcategory: 'Other',
  Type: 'Expense',
  Amount: '12.50',
  Currency: 'UAH',
};

const buildFoodKey = (rowIndex: number): string =>
  buildLegacyImportKey({ record: FOOD_RECORD, rowIndex });

const findParentName = (
  overrides: Partial<Parameters<typeof findKeyParentName>[0]>,
): string | undefined =>
  findKeyParentName({
    importKey: buildFoodKey(0),
    date: '2025-03-01',
    subcategoryName: 'Other',
    type: 'expense',
    amount: '12.50',
    currency: 'UAH',
    currentParentName: 'Food',
    parentNameList: PARENT_NAME_LIST,
    ...overrides,
  });

describe('findKeyParentName', () => {
  it('returns the current parent when the key was built with it', () => {
    expect(findParentName({})).toBe('Food');
  });

  it('returns another parent when the key was built with that one', () => {
    expect(findParentName({ currentParentName: 'Transport' })).toBe('Food');
  });

  it.each(['Food', 'Transport'])(
    'finds the key of the last old position, above the row limit, linked to %s',
    (currentParentName) => {
      expect(
        findParentName({ importKey: buildFoodKey(LAST_LEGACY_ROW_INDEX), currentParentName }),
      ).toBe('Food');
    },
  );

  it('returns nothing for a position that no old key was made for', () => {
    expect(
      findParentName({ importKey: buildFoodKey(FIRST_INDEX_WITHOUT_LEGACY_KEY) }),
    ).toBeUndefined();
  });

  it('returns nothing when a field changed after the import', () => {
    expect(findParentName({ amount: '13.00' })).toBeUndefined();
  });

  it('returns nothing when the parent of the key is not in the list', () => {
    expect(
      findParentName({ currentParentName: 'Transport', parentNameList: ['Home', 'Transport'] }),
    ).toBeUndefined();
  });

  it.each([0, 1])('proves the parent of the identical row %i by a new key', (ordinal) => {
    const importKey = buildImportKeyList([FOOD_RECORD, FOOD_RECORD])[ordinal] ?? '';

    expect(findParentName({ importKey, currentParentName: 'Transport' })).toBe('Food');
  });

  it('proves no parent by a new key when a field changed after the import', () => {
    const [importKey = ''] = buildImportKeyList([FOOD_RECORD]);

    expect(findParentName({ importKey, amount: '13.00' })).toBeUndefined();
  });
});
