import { afterEach, describe, expect, it, vi } from 'vitest';

import { transactionFormSchema } from './transaction-form-schema';

const FIRST_ISSUE_INDEX = 0;

const VALID_INPUT = {
  type: 'expense',
  amount: '12.5',
  currency: 'UAH',
  categoryId: 'category-id',
  date: '2025-02-03',
  note: '',
};

describe('transactionFormSchema', () => {
  it('normalizes a valid amount to a two-decimal string', () => {
    const actual = transactionFormSchema.safeParse(VALID_INPUT);

    expect(actual.success).toBe(true);
    expect(actual.data?.amount).toBe('12.50');
  });

  it('rejects a zero amount with the amountInvalid message key', () => {
    const actual = transactionFormSchema.safeParse({ ...VALID_INPUT, amount: '0' });

    expect(actual.success).toBe(false);
    expect(actual.error?.issues[FIRST_ISSUE_INDEX]?.message).toBe('amountInvalid');
  });

  it('rejects a negative amount', () => {
    const actual = transactionFormSchema.safeParse({ ...VALID_INPUT, amount: '-5.00' });

    expect(actual.success).toBe(false);
  });

  it('rejects an amount with more than two fraction digits', () => {
    const actual = transactionFormSchema.safeParse({ ...VALID_INPUT, amount: '12.345' });

    expect(actual.success).toBe(false);
  });

  it('rejects an empty category', () => {
    const actual = transactionFormSchema.safeParse({ ...VALID_INPUT, categoryId: '' });

    expect(actual.success).toBe(false);
  });

  it('rejects a malformed date', () => {
    const actual = transactionFormSchema.safeParse({ ...VALID_INPUT, date: '03-02-2025' });

    expect(actual.success).toBe(false);
  });

  it('rejects a format-valid but non-existent calendar date', () => {
    const actual = transactionFormSchema.safeParse({ ...VALID_INPUT, date: '2025-02-30' });

    expect(actual.success).toBe(false);
    expect(actual.error?.issues[FIRST_ISSUE_INDEX]?.message).toBe('dateInvalid');
  });

  it('reports a malformed date only as invalid', () => {
    const actual = transactionFormSchema.safeParse({ ...VALID_INPUT, date: '' });

    expect(actual.error?.issues.map((issue) => issue.message)).toEqual(['dateInvalid']);
  });

  it('trims a whitespace-only note to an empty string', () => {
    const actual = transactionFormSchema.safeParse({ ...VALID_INPUT, note: '   ' });

    expect(actual.success).toBe(true);
    expect(actual.data?.note).toBe('');
  });
});

describe('the decimal mark of the amount', () => {
  it.each(['12,5', '12,50', '12.5'])('reads the amount "%s" as 12.50', (amount) => {
    expect(transactionFormSchema.safeParse({ ...VALID_INPUT, amount }).data?.amount).toBe('12.50');
  });

  it.each(['1,234.50', '1.234,50', '1,2,3', '1,234', '0,00'])(
    'rejects the amount "%s" only with the amountInvalid message key',
    (amount) => {
      const actual = transactionFormSchema.safeParse({ ...VALID_INPUT, amount });

      expect(actual.error?.issues.map((issue) => issue.message)).toEqual(['amountInvalid']);
    },
  );
});

describe('the bounds of the transaction date', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each(['2000-01-01', '2027-12-31'])('accepts %s in 2026', (date) => {
    vi.useFakeTimers({ now: new Date('2026-06-15T12:00:00.000Z') });

    expect(transactionFormSchema.safeParse({ ...VALID_INPUT, date }).success).toBe(true);
  });

  it.each(['1999-12-31', '2028-01-01', '2205-03-25'])(
    'rejects %s in 2026 with the dateOutOfRange message key',
    (date) => {
      vi.useFakeTimers({ now: new Date('2026-06-15T12:00:00.000Z') });

      const actual = transactionFormSchema.safeParse({ ...VALID_INPUT, date });

      expect(actual.error?.issues.map((issue) => issue.message)).toEqual(['dateOutOfRange']);
    },
  );
});
