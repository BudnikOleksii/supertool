import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';

import { UpdateRecurringTransactionDto } from './update-recurring-transaction.dto';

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
  const errorList = await validate(plainToInstance(UpdateRecurringTransactionDto, input));

  return errorList.flatMap((error) => Object.values(error.constraints ?? {}));
};

describe('UpdateRecurringTransactionDto', () => {
  it.each([
    ['a full set of values', { note: 'Rent', endDate: '2027-12-05' }],
    ['no note and no end date', {}],
  ])('accepts %s', async (_name, change) => {
    expect(await getMessageList({ ...VALID_INPUT, ...change })).toEqual([]);
  });

  it.each<[field: string, value: unknown]>([
    ['amount', undefined],
    ['step', 0],
    ['endDate', null],
    ['endDate', '2027-01-04'],
    ['note', 'a\u0000b'],
  ])('refuses %s = %j and names only that field', async (field, value) => {
    const messageList = await getMessageList({ ...VALID_INPUT, [field]: value });

    expect(messageList.length).toBeGreaterThan(0);
    expect(messageList.every((message) => message.startsWith(`${field} `))).toBe(true);
  });
});
