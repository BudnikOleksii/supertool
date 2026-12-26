import { describe, expect, it } from 'vitest';

import { TRANSACTION_IMPORT_MAX_ROWS } from '@supertool/config/src/api-limits/transaction-import';

import { buildImportKey } from './build-import-key';
import { findKeyParentName } from './find-key-parent-name';

const PARENT_NAME_LIST = ['Food', 'Home', 'Transport'];
const LAST_ROW_INDEX = TRANSACTION_IMPORT_MAX_ROWS - 1;

const buildFoodKey = (rowIndex: number): string =>
  buildImportKey({
    record: {
      Date: '03/01/2025 10:00:00',
      Category: 'Food',
      Subcategory: 'Other',
      Type: 'Expense',
      Amount: 12.5,
      Currency: 'UAH',
    },
    rowIndex,
  });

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
    'finds the key of the last row an import accepts, linked to %s',
    (currentParentName) => {
      expect(findParentName({ importKey: buildFoodKey(LAST_ROW_INDEX), currentParentName })).toBe(
        'Food',
      );
    },
  );

  it('returns nothing for a row index that no import accepts', () => {
    expect(
      findParentName({ importKey: buildFoodKey(TRANSACTION_IMPORT_MAX_ROWS) }),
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
});
