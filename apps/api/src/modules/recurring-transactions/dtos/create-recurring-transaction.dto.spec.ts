import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';

import {
  RECURRING_TRANSACTION_MAX_STEP,
  RECURRING_TRANSACTION_MIN_STEP,
} from '@supertool/config/src/api-limits/recurring-transaction';

import { CreateRecurringTransactionDto } from './create-recurring-transaction.dto';

const NUMERIC_AMOUNT = 100;
const FRACTIONAL_STEP = 1.5;

const VALID_INPUT = {
  type: 'expense',
  amount: '15000',
  currency: 'UAH',
  categoryId: 'category-id',
  startDate: '2027-01-05',
  interval: 'month',
  step: 1,
};

const getMessageList = async (input: Record<string, unknown>): Promise<string[]> => {
  const errorList = await validate(plainToInstance(CreateRecurringTransactionDto, input));

  return errorList.flatMap((error) => Object.values(error.constraints ?? {}));
};

describe('CreateRecurringTransactionDto', () => {
  it.each([
    ['no note and no end date', {}],
    ['the lowest step', { step: RECURRING_TRANSACTION_MIN_STEP }],
    ['the highest step', { step: RECURRING_TRANSACTION_MAX_STEP }],
    ['a note', { note: 'Rent' }],
    ['an end date equal to the start date', { endDate: VALID_INPUT.startDate }],
  ])('accepts %s', async (_name, change) => {
    expect(await getMessageList({ ...VALID_INPUT, ...change })).toEqual([]);
  });

  it.each<[field: string, value: unknown]>([
    ['amount', '0'],
    ['amount', '-1'],
    ['amount', '1.234'],
    ['amount', 'abc'],
    ['amount', NUMERIC_AMOUNT],
    ['type', 'transfer'],
    ['currency', 'XXX'],
    ['interval', 'hour'],
    ['step', RECURRING_TRANSACTION_MIN_STEP - 1],
    ['step', RECURRING_TRANSACTION_MAX_STEP + 1],
    ['step', FRACTIONAL_STEP],
    ['step', '2'],
    ['step', null],
    ['step', undefined],
    ['startDate', '2027-02-30'],
    ['startDate', '2027-1-5'],
    ['endDate', '2027-02-30'],
    ['endDate', '2027-1-5'],
    ['endDate', null],
    ['endDate', '2027-01-04'],
    ['note', 'a\u0000b'],
    ['categoryId', 'a\u0000b'],
  ])('refuses %s = %j and names only that field', async (field, value) => {
    const messageList = await getMessageList({ ...VALID_INPUT, [field]: value });

    expect(messageList.length).toBeGreaterThan(0);
    expect(messageList.every((message) => message.startsWith(`${field} `))).toBe(true);
  });
});
