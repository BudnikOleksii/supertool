import { UnprocessableEntityException } from '@nestjs/common';
import { DrizzleQueryError } from 'drizzle-orm';
import { DatabaseError } from 'pg';
import { describe, expect, it, vi } from 'vitest';

import type { Database } from '../../database/database.types';

import { TransactionCategoriesRepository } from './transaction-categories.repository';

const MESSAGE_LENGTH = 100;
const MAX_RUN_COUNT = 5;
const RUN_COUNT_AFTER_ONE_REFUSAL = 2;
const LAST_INDEX = -1;

const buildLinkRefusal = (): DrizzleQueryError =>
  new DrizzleQueryError(
    'delete',
    [],
    Object.assign(new DatabaseError('refused', MESSAGE_LENGTH, 'error'), {
      code: '23503',
      constraint: 'transaction_categories_parent_id_transaction_categories_id_fk',
    }),
  );

const buildRepository = () => {
  const transaction = vi.fn(async (run: (tx: object) => Promise<unknown>) => run({}));

  return {
    repository: new TransactionCategoriesRepository({ transaction } as unknown as Database),
    transaction,
  };
};

describe('TransactionCategoriesRepository.runDeleteTransaction', () => {
  it('runs the callback again in a new transaction after a refused category link', async () => {
    const { repository, transaction } = buildRepository();
    const callback = vi.fn().mockRejectedValueOnce(buildLinkRefusal()).mockResolvedValue('done');

    await expect(repository.runDeleteTransaction(callback)).resolves.toBe('done');

    expect(transaction).toHaveBeenCalledTimes(RUN_COUNT_AFTER_ONE_REFUSAL);
    const [[firstRepository], [secondRepository]] = callback.mock.calls as [[unknown], [unknown]];
    expect(firstRepository).toBeInstanceOf(TransactionCategoriesRepository);
    expect(secondRepository).toBeInstanceOf(TransactionCategoriesRepository);
    expect(secondRepository).not.toBe(firstRepository);
  });

  it('ends with the last refusal after five runs', async () => {
    const { repository, transaction } = buildRepository();
    const refusalList = Array.from({ length: MAX_RUN_COUNT }, buildLinkRefusal);
    const callback = vi.fn().mockResolvedValue('a sixth run');
    refusalList.forEach((refusal) => callback.mockRejectedValueOnce(refusal));

    await expect(repository.runDeleteTransaction(callback)).rejects.toBe(
      refusalList.at(LAST_INDEX),
    );

    expect(transaction).toHaveBeenCalledTimes(MAX_RUN_COUNT);
  });

  it.each([
    ['a lost connection', new Error('lost')],
    ['a 422 of the callback', new UnprocessableEntityException()],
  ])('does not run again after %s', async (_name, error) => {
    const { repository, transaction } = buildRepository();
    const callback = vi.fn().mockRejectedValue(error);

    await expect(repository.runDeleteTransaction(callback)).rejects.toBe(error);

    expect(transaction).toHaveBeenCalledTimes(1);
  });
});
