import { describe, expect, it } from 'vitest';

import type { RecurringTransactionFormValues } from './recurring-transaction-form-schema';

import { buildRecurringTransactionRequestBody } from './build-recurring-transaction-request-body';

const VALUES: RecurringTransactionFormValues = {
  type: 'expense',
  amount: '1234.50',
  currency: 'UAH',
  categoryId: 'category-1',
  note: 'Rent',
  startDate: '2026-02-03',
  interval: 'month',
  step: '2',
  endDate: '2026-12-31',
};

describe('buildRecurringTransactionRequestBody', () => {
  it('sends the amount as a string and the step as a number', () => {
    expect(buildRecurringTransactionRequestBody(VALUES)).toStrictEqual({ ...VALUES, step: 2 });
  });

  it('leaves out an empty note and an empty end date', () => {
    const { note: _note, endDate: _endDate, ...requiredValues } = VALUES;

    expect(
      buildRecurringTransactionRequestBody({ ...VALUES, note: '', endDate: '' }),
    ).toStrictEqual({ ...requiredValues, step: 2 });
  });
});
