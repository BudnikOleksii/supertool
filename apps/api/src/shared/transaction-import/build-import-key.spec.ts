import { describe, expect, it } from 'vitest';

import type { SeedSourceRecord } from './seed.types';

import { buildImportKeyList, buildLegacyImportKey } from './build-import-key';

const inputRecord: SeedSourceRecord = {
  Date: '02/03/2025 15:41:12',
  Category: 'Транспорт',
  Type: 'Expense',
  Amount: '303.00',
  Currency: 'UAH',
  Subcategory: 'Tаксі',
};

describe('buildLegacyImportKey', () => {
  it('is deterministic for the same record and row index', () => {
    const first = buildLegacyImportKey({ record: inputRecord, rowIndex: 1 });
    const second = buildLegacyImportKey({ record: inputRecord, rowIndex: 1 });

    expect(first).toBe(second);
  });

  it('produces a 64-character SHA-256 hex digest', () => {
    const actual = buildLegacyImportKey({ record: inputRecord, rowIndex: 0 });

    expect(actual).toMatch(/^[a-f0-9]{64}$/u);
  });

  it('changes when the source row index changes', () => {
    const atIndexOne = buildLegacyImportKey({ record: inputRecord, rowIndex: 1 });
    const atIndexTwo = buildLegacyImportKey({ record: inputRecord, rowIndex: 2 });

    expect(atIndexOne).not.toBe(atIndexTwo);
  });

  it('changes when a normalized field changes', () => {
    const original = buildLegacyImportKey({ record: inputRecord, rowIndex: 0 });
    const withDifferentAmount = buildLegacyImportKey({
      record: { ...inputRecord, Amount: '304.00' },
      rowIndex: 0,
    });

    expect(original).not.toBe(withDifferentAmount);
  });

  it('treats a missing subcategory as an empty field', () => {
    const { Subcategory: _subcategory, ...withoutSubcategory } = inputRecord;
    const explicitEmpty = buildLegacyImportKey({
      record: { ...withoutSubcategory, Subcategory: '' },
      rowIndex: 0,
    });
    const missing = buildLegacyImportKey({ record: withoutSubcategory, rowIndex: 0 });

    expect(missing).toBe(explicitEmpty);
  });

  it('keeps the key of a record with a subcategory', () => {
    expect(buildLegacyImportKey({ record: inputRecord, rowIndex: 7 })).toBe(
      'a8c069aa6909227a347187b5cbc981a9981713096461da4d68660aaade98d79d',
    );
  });

  it('keeps the key of a record without a subcategory', () => {
    const { Subcategory: _subcategory, ...withoutSubcategory } = inputRecord;

    expect(buildLegacyImportKey({ record: withoutSubcategory, rowIndex: 7 })).toBe(
      '7db4d6f6025ff37f46e5ee7c24b947c214acc1da46797a063df92659d485e5ae',
    );
  });
});

const checkIsSameKey = (first: SeedSourceRecord, second: SeedSourceRecord): boolean =>
  buildImportKeyList([first])[0] === buildImportKeyList([second])[0];

describe('buildImportKeyList', () => {
  it('builds the key that the migration writes in SQL', () => {
    expect(buildImportKeyList([inputRecord])).toEqual([
      'v2:e4b0a79de6cbd18d4c298a348f1fc8ad817d4b22544b33e35827b36ed83cb213:0',
    ]);
  });

  it('gives a row the same key at another position', () => {
    const otherRecord = { ...inputRecord, Amount: '304.00' };

    const [key, otherKey] = buildImportKeyList([inputRecord, otherRecord]);

    expect(buildImportKeyList([otherRecord, inputRecord])).toEqual([otherKey, key]);
  });

  it('counts identical rows from the top of the file', () => {
    const otherRecord = { ...inputRecord, Amount: '304.00' };

    const importKeyList = buildImportKeyList([inputRecord, otherRecord, inputRecord, inputRecord]);

    const [prefix = '', otherPrefix = ''] = importKeyList.map((importKey) =>
      importKey.replace(/\d+$/u, ''),
    );
    expect(importKeyList).toEqual([`${prefix}0`, `${otherPrefix}0`, `${prefix}1`, `${prefix}2`]);
    expect(new Set(importKeyList).size).toBe(importKeyList.length);
  });

  it.each([
    ['the time of the date', { Date: '02/03/2025' }, { Date: '02/03/2025 15:41:12' }],
    ['the notation of the amount', { Amount: '10.5' }, { Amount: '10.50' }],
  ])('takes rows that differ only in %s as identical', (_label, first, second) => {
    expect(checkIsSameKey({ ...inputRecord, ...first }, { ...inputRecord, ...second })).toBe(true);
  });

  it('takes a missing and an empty subcategory as identical', () => {
    const { Subcategory: _subcategory, ...withoutSubcategory } = inputRecord;

    expect(checkIsSameKey(withoutSubcategory, { ...withoutSubcategory, Subcategory: '' })).toBe(
      true,
    );
  });

  it.each([
    { Date: '02/04/2025' },
    { Category: 'Їжа' },
    { Subcategory: 'Метро' },
    { Type: 'Income' },
    { Amount: '304.00' },
    { Currency: 'USD' },
  ])('gives another key when the row has %o', (changes) => {
    expect(checkIsSameKey(inputRecord, { ...inputRecord, ...changes })).toBe(false);
  });
});
