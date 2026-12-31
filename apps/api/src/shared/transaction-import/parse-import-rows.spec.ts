import { describe, expect, it } from 'vitest';

import {
  AMOUNT_ROW_ERROR,
  buildRowError,
  VALID_IMPORT_ROW,
  WRONG_ROW_LIST,
} from '../../../test/helpers/import-rows';
import { parseImportRows } from './parse-import-rows';

const VALID_RECORD = { ...VALID_IMPORT_ROW, Amount: '1588.29' };
const WRONG_ROW_COUNT = 51;

describe('parseImportRows', () => {
  it('returns the records in the order of the rows', () => {
    const otherRow = { ...VALID_IMPORT_ROW, Category: 'Транспорт' };

    expect(parseImportRows([VALID_IMPORT_ROW, otherRow])).toEqual({
      recordList: [VALID_RECORD, { ...VALID_RECORD, Category: 'Транспорт' }],
      rowErrorList: [],
    });
  });

  it.each([
    { amount: 10.5, expected: '10.50' },
    { amount: '10.005', expected: '10.01' },
    { amount: 0.005, expected: '0.01' },
    { amount: 999_999_999_999.99, expected: '999999999999.99' },
  ])('converts the amount $amount to the string $expected', ({ amount, expected }) => {
    const { recordList } = parseImportRows([{ ...VALID_IMPORT_ROW, Amount: amount }]);

    expect(recordList).toEqual([{ ...VALID_RECORD, Amount: expected }]);
  });

  it.each([{ amount: 1_000_000_000_000 }, { amount: 'NaN' }, { amount: undefined }])(
    'refuses the amount $amount',
    ({ amount }) => {
      expect(parseImportRows([{ ...VALID_IMPORT_ROW, Amount: amount }])).toEqual({
        recordList: [],
        rowErrorList: [buildRowError({ rowNumber: 1, ...AMOUNT_ROW_ERROR })],
      });
    },
  );

  it.each([undefined, null, '', ' '])('takes the subcategory %o as none', (subcategory) => {
    const { Subcategory: _subcategory, ...recordWithoutSubcategory } = VALID_RECORD;

    expect(parseImportRows([{ ...VALID_IMPORT_ROW, Subcategory: subcategory }])).toEqual({
      recordList: [recordWithoutSubcategory],
      rowErrorList: [],
    });
  });

  it.each(WRONG_ROW_LIST)('refuses $label and keeps the other rows', ({ row, reason, error }) => {
    expect(parseImportRows([VALID_IMPORT_ROW, row])).toEqual({
      recordList: [VALID_RECORD],
      rowErrorList: [{ rowNumber: 2, reason, message: `Row 2: ${error}` }],
    });
  });

  it('names every wrong field of every wrong row', () => {
    const wrongRow = { ...VALID_IMPORT_ROW, Type: 'Transfer', Amount: 0 };

    const { rowErrorList } = parseImportRows(
      Array.from({ length: WRONG_ROW_COUNT }, () => wrongRow),
    );

    expect(rowErrorList).toHaveLength(WRONG_ROW_COUNT + WRONG_ROW_COUNT);
    expect(rowErrorList).toContainEqual(
      buildRowError({ rowNumber: WRONG_ROW_COUNT, ...AMOUNT_ROW_ERROR }),
    );
  });
});
