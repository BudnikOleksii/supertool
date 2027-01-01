import { describe, expect, it } from 'vitest';

import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';

import { categoryFormSchema, categoryInputSchema } from './category-form-schema';

const LONGEST_NAME = 'a'.repeat(NAME_MAX_LENGTH);

const getNameError = (name: string): string | undefined => {
  const { error } = categoryFormSchema.safeParse({
    name,
    type: 'expense',
    parentId: '',
    monthlyLimit: '',
  });
  const [issue] = error?.issues ?? [];

  return issue?.message;
};

describe('categoryFormSchema', () => {
  it('accepts a name up to the limit of the API, without the spaces around it', () => {
    expect(getNameError(LONGEST_NAME)).toBeUndefined();
    expect(getNameError(`  ${LONGEST_NAME}  `)).toBeUndefined();
  });

  it('names what is wrong with a name', () => {
    expect(getNameError(`${LONGEST_NAME}a`)).toBe('nameTooLong');
    expect(getNameError('   ')).toBe('nameRequired');
  });
});

const VALUES = { name: 'Food', type: 'expense', parentId: '', monthlyLimit: '' };

const LIMIT_ISSUE = { path: ['monthlyLimit'], message: 'monthlyLimitInvalid' };

const WRONG_LIMIT_LIST = ['0', '0,00', '-1', '1.234', '1000000000000', '1,234.50', 'abc'];

const getIssueList = (values: object): object[] =>
  (categoryFormSchema.safeParse({ ...VALUES, ...values }).error?.issues ?? []).map(
    ({ path, message }) => ({ path, message }),
  );

describe('the monthly limit in categoryFormSchema', () => {
  it.each(['', '  ', '5000', '1200,5', '1200.50', ' 12 ', '999999999999.99'])(
    'accepts the text "%s"',
    (monthlyLimit) => {
      expect(getIssueList({ monthlyLimit })).toEqual([]);
    },
  );

  it.each(WRONG_LIMIT_LIST)('rejects the text "%s" at the field', (monthlyLimit) => {
    expect(getIssueList({ monthlyLimit })).toEqual([LIMIT_ISSUE]);
  });

  it('does not check the text of an income category', () => {
    expect(getIssueList({ monthlyLimit: 'abc', type: 'income' })).toEqual([]);
  });

  it('does not check the text while a parent is chosen', () => {
    expect(getIssueList({ monthlyLimit: 'abc', parentId: 'food' })).toEqual([]);
  });

  it('names an empty name and a wrong limit together', () => {
    expect(getIssueList({ name: '', monthlyLimit: '0' })).toEqual([
      { path: ['name'], message: 'nameRequired' },
      LIMIT_ISSUE,
    ]);
  });
});

const parseLimit = (monthlyLimit: unknown) =>
  categoryInputSchema.safeParse({ ...VALUES, monthlyLimit });

describe('the monthly limit in categoryInputSchema', () => {
  it('makes a string with two decimals of the amount', () => {
    expect(parseLimit({ amount: '1200,5', currency: 'UAH' }).data?.monthlyLimit).toEqual({
      amount: '1200.50',
      currency: 'UAH',
    });
  });

  it('keeps null and a missing limit apart', () => {
    expect(parseLimit(null).data?.monthlyLimit).toBeNull();
    expect(parseLimit(undefined).data).toHaveProperty('monthlyLimit', undefined);
    expect(parseLimit(undefined).success).toBe(true);
  });

  it.each(WRONG_LIMIT_LIST)('rejects the amount "%s"', (amount) => {
    expect(parseLimit({ amount, currency: 'UAH' }).success).toBe(false);
  });

  it('rejects an unknown currency', () => {
    expect(parseLimit({ amount: '5', currency: 'ABC' }).success).toBe(false);
  });
});
