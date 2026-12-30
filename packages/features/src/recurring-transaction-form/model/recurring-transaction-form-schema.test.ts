import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { recurringTransactionFormSchema } from './recurring-transaction-form-schema';

const VALID_INPUT = {
  type: 'expense',
  amount: '12.5',
  currency: 'UAH',
  categoryId: 'category-id',
  note: '',
  startDate: '2026-02-03',
  interval: 'month',
  step: '1',
  endDate: '',
};

const parseValues = (override: Record<string, unknown> = {}) =>
  recurringTransactionFormSchema.safeParse({ ...VALID_INPUT, ...override });

const getIssueList = (override: Record<string, unknown>) =>
  parseValues(override).error?.issues.map(({ path, message }) => [path.join('.'), message]);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-06-15T12:00:00.000Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('recurringTransactionFormSchema', () => {
  it('keeps the amount a string with two decimals', () => {
    expect(parseValues({ amount: ' 1234.5 ' }).data?.amount).toBe('1234.50');
  });

  it.each(['12,5', '12,50', '12.5'])('reads the amount "%s" as 12.50', (amount) => {
    expect(parseValues({ amount }).data?.amount).toBe('12.50');
  });

  it.each(['', '0', '-5.00', '12.345', 'abc', '1,234.50', '1.234,50', '1,2,3', '1,234', '0,00'])(
    'rejects the amount "%s"',
    (amount) => {
      expect(getIssueList({ amount })).toEqual([['amount', 'amountInvalid']]);
    },
  );

  it.each([
    ['type', 'transfer', 'typeInvalid'],
    ['currency', undefined, 'currencyInvalid'],
    ['categoryId', '', 'categoryRequired'],
  ])('rejects the %s %j', (field, value, message) => {
    expect(getIssueList({ [field]: value })).toEqual([[field, message]]);
  });

  it('rejects an interval that does not exist', () => {
    expect(parseValues({ interval: 'decade' }).success).toBe(false);
  });

  it('takes its own output, because the action checks it again', () => {
    const { data } = parseValues({ note: ' Rent ', step: ' 7 ', endDate: '2026-02-03' });

    expect(data).toEqual({
      ...VALID_INPUT,
      amount: '12.50',
      note: 'Rent',
      step: '7',
      endDate: '2026-02-03',
    });
    expect(recurringTransactionFormSchema.safeParse(data).data).toEqual(data);
  });
});

describe('the step', () => {
  it.each(['1', '99', ' 7 '])('accepts "%s"', (step) => {
    expect(parseValues({ step }).success).toBe(true);
  });

  it.each(['', '0', '100', '-1', '1.5', '1e1', 'abc'])('rejects "%s"', (step) => {
    expect(getIssueList({ step })).toEqual([['step', 'stepInvalid']]);
  });
});

describe('the start date', () => {
  it.each(['2000-01-01', '2027-12-31'])('accepts %s in 2026', (startDate) => {
    expect(parseValues({ startDate }).success).toBe(true);
  });

  it.each(['1999-12-31', '2028-01-01'])('rejects %s in 2026 as out of range', (startDate) => {
    expect(getIssueList({ startDate })).toEqual([['startDate', 'startDateOutOfRange']]);
  });

  it.each(['', '2026-02-30'])('rejects "%s" as no date', (startDate) => {
    expect(getIssueList({ startDate })).toEqual([['startDate', 'dateInvalid']]);
  });
});

describe('the end date', () => {
  it.each(['', '2026-02-03', '2999-12-31'])('accepts "%s"', (endDate) => {
    expect(parseValues({ endDate }).success).toBe(true);
  });

  it('rejects a day before the start date', () => {
    expect(getIssueList({ endDate: '2026-02-02' })).toEqual([['endDate', 'endDateBeforeStart']]);
  });

  it('rejects a date that is not in the calendar', () => {
    expect(getIssueList({ endDate: '2026-02-30' })).toEqual([['endDate', 'dateInvalid']]);
  });

  it('is compared with the start date also when another field is not valid', () => {
    expect(getIssueList({ endDate: '2026-02-02', categoryId: '' })).toEqual([
      ['categoryId', 'categoryRequired'],
      ['endDate', 'endDateBeforeStart'],
    ]);
  });

  it('is not compared with a start date that is not valid', () => {
    expect(getIssueList({ startDate: '', endDate: '2026-02-02' })).toEqual([
      ['startDate', 'dateInvalid'],
    ]);
  });
});
