import { hash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';

import type { SeedSourceRecord } from './seed.types';

import { buildImportKeyList, buildLegacyImportKey } from './build-import-key';
import { planImport } from './plan-import';

vi.mock(import('node:crypto'), { spy: true });
vi.mock('@supertool/config/src/api-limits/transaction-import', () => ({
  TRANSACTION_IMPORT_MAX_ROWS: 10,
}));

const FOOD_RECORD: SeedSourceRecord = {
  Date: '2025-03-01',
  Category: 'Food',
  Type: 'Expense',
  Amount: '1.00',
  Currency: 'UAH',
};
const TRANSPORT_RECORD: SeedSourceRecord = { ...FOOD_RECORD, Category: 'Transport' };
const OTHER_ROW_INDEX = 7;
const PROVEN_ROW_COUNT = 2;
const LAST_LEGACY_ROW_INDEX = 2999;

const buildFoodKeyList = (count: number): string[] =>
  buildImportKeyList(Array.from({ length: count }, () => FOOD_RECORD));

const buildLegacyFoodKey = (rowIndex: number): string =>
  buildLegacyImportKey({ record: FOOD_RECORD, rowIndex });

const getKnownList = (recordList: SeedSourceRecord[], existingKeyList: string[]): boolean[] =>
  planImport({ recordList, existingImportKeySet: new Set(existingKeyList) }).map(
    ({ isKnown }) => isKnown,
  );

describe('planImport', () => {
  it('returns every row of the file in its order, with its new key', () => {
    const recordList = [FOOD_RECORD, TRANSPORT_RECORD, FOOD_RECORD];

    const plannedRowList = planImport({ recordList, existingImportKeySet: new Set() });

    expect(plannedRowList.map(({ record }) => record)).toEqual(recordList);
    expect(plannedRowList.map(({ importKey }) => importKey)).toEqual(
      buildImportKeyList(recordList),
    );
  });

  it('knows a row whose new key exists', () => {
    expect(getKnownList([TRANSPORT_RECORD, FOOD_RECORD], buildFoodKeyList(1))).toEqual([
      false,
      true,
    ]);
  });

  it.each([
    ['the same position', 1],
    ['another position', OTHER_ROW_INDEX],
    ['the first position', 0],
    ['the last old position, above the row limit', LAST_LEGACY_ROW_INDEX],
  ])('knows a row by an old key of %s', (_label, legacyRowIndex) => {
    expect(
      getKnownList([TRANSPORT_RECORD, FOOD_RECORD], [buildLegacyFoodKey(legacyRowIndex)]),
    ).toEqual([false, true]);
  });

  it('knows three identical rows by two new keys and one old key', () => {
    const existingKeyList = [...buildFoodKeyList(PROVEN_ROW_COUNT), buildLegacyFoodKey(0)];

    expect(getKnownList([FOOD_RECORD, FOOD_RECORD, FOOD_RECORD], existingKeyList)).toEqual([
      true,
      true,
      true,
    ]);
  });

  it('takes only the fourth identical row as new, with a key that is free', () => {
    const existingImportKeySet = new Set([
      ...buildFoodKeyList(PROVEN_ROW_COUNT),
      buildLegacyFoodKey(0),
    ]);
    const recordList = [FOOD_RECORD, FOOD_RECORD, FOOD_RECORD, FOOD_RECORD];

    const newRowList = planImport({ recordList, existingImportKeySet }).filter(
      ({ isKnown }) => !isKnown,
    );

    expect(newRowList).toHaveLength(1);
    expect(existingImportKeySet.has(newRowList[0]?.importKey ?? '')).toBe(false);
  });

  it('never knows two rows by one old key', () => {
    expect(
      getKnownList([FOOD_RECORD, FOOD_RECORD], [buildLegacyFoodKey(1)]).filter(Boolean),
    ).toHaveLength(1);
  });

  it('computes no old key when the account has none', () => {
    const recordList = [FOOD_RECORD, TRANSPORT_RECORD];

    const existingKeyList = buildFoodKeyList(1);
    vi.mocked(hash).mockClear();

    getKnownList(recordList, existingKeyList);

    expect(hash).toHaveBeenCalledTimes(recordList.length);
  });
});
