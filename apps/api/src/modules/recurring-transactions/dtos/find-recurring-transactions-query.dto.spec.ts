import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';

import { RECURRING_TRANSACTION_STATUS_LIST } from '@supertool/config/src/api-limits/recurring-transaction';

import { FindRecurringTransactionsQueryDto } from './find-recurring-transactions-query.dto';

const getMessageList = async (input: Record<string, unknown>): Promise<string[]> => {
  const errorList = await validate(plainToInstance(FindRecurringTransactionsQueryDto, input));

  return errorList.flatMap((error) => Object.values(error.constraints ?? {}));
};

describe('FindRecurringTransactionsQueryDto', () => {
  it.each([
    ...RECURRING_TRANSACTION_STATUS_LIST.map((status) => ({ status })),
    {},
    { status: 'paused', page: '2', limit: '10' },
  ])('accepts %j', async (input) => {
    expect(await getMessageList(input)).toEqual([]);
  });

  it.each([{ status: 'unknown' }, { status: '' }, { status: ['active', 'paused'] }])(
    'refuses %j and names the status',
    async (input) => {
      const messageList = await getMessageList(input);

      expect(messageList).toHaveLength(1);
      expect(messageList[0]).toMatch(/^status /u);
    },
  );

  it('still checks the page', async () => {
    expect(await getMessageList({ status: 'active', page: '0' })).toHaveLength(1);
  });
});
