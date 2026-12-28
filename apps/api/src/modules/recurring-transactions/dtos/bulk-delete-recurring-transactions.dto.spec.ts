import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';

import {
  MAX_BULK_DELETE_IDS,
  MIN_BULK_DELETE_IDS,
} from '@supertool/config/src/api-limits/transaction-bulk';

import { BulkDeleteRecurringTransactionsDto } from './bulk-delete-recurring-transactions.dto';

const NON_STRING_ENTRY = 123;

const getWrongFieldList = async (idList: unknown): Promise<string[]> => {
  const errorList = await validate(plainToInstance(BulkDeleteRecurringTransactionsDto, { idList }));

  return errorList.map(({ property }) => property);
};

const buildIdList = (size: number): string[] =>
  Array.from({ length: size }, (_value, index) => `id-${index}`);

describe('BulkDeleteRecurringTransactionsDto', () => {
  it.each([MIN_BULK_DELETE_IDS, MAX_BULK_DELETE_IDS])('accepts %i id(s)', async (size) => {
    expect(await getWrongFieldList(buildIdList(size))).toEqual([]);
  });

  it.each([
    ['no list', undefined],
    ['no id', []],
    ['more ids than the limit', buildIdList(MAX_BULK_DELETE_IDS + 1)],
    ['one id twice', ['id-1', 'id-1']],
    ['a value that is not a text', [NON_STRING_ENTRY]],
    ['U+0000 in an id', ['a\u0000b']],
  ])('refuses %s', async (_name, idList) => {
    expect(await getWrongFieldList(idList)).toEqual(['idList']);
  });
});
