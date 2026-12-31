import { UnprocessableEntityException } from '@nestjs/common';
import { DrizzleQueryError } from 'drizzle-orm';
import { DatabaseError } from 'pg';
import { describe, expect, it, vi } from 'vitest';

import type { Database } from '../../database/database.types';

import { CategoryNameTakenError } from '../../shared/errors/category-name-taken-error';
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
    ['a name that is taken', new CategoryNameTakenError()],
  ])('does not run again after %s', async (_name, error) => {
    const { repository, transaction } = buildRepository();
    const callback = vi.fn().mockRejectedValue(error);

    await expect(repository.runDeleteTransaction(callback)).rejects.toBe(error);

    expect(transaction).toHaveBeenCalledTimes(1);
  });
});

const runWithFailure = async (error: Error): Promise<void> => {
  const update = () => ({ set: () => ({ where: vi.fn().mockRejectedValue(error) }) });

  return new TransactionCategoriesRepository({
    update,
  } as unknown as Database).reassignChildren({
    fromParentId: 'c1',
    toParentId: null,
    userId: 'user-id',
  });
};

describe('TransactionCategoriesRepository.reassignChildren', () => {
  it('names the refusal of a name that is taken and keeps its cause', async () => {
    const refusal = new DrizzleQueryError(
      'update',
      [],
      Object.assign(new DatabaseError('refused', MESSAGE_LENGTH, 'error'), {
        code: '23505',
        constraint: 'transaction_categories_user_id_name_type_parent_id_unique',
      }),
    );

    const moving = runWithFailure(refusal);

    await expect(moving).rejects.toBeInstanceOf(CategoryNameTakenError);
    await expect(moving).rejects.toHaveProperty('cause', refusal);
  });

  it('passes another refusal on unchanged', async () => {
    const refusal = buildLinkRefusal();

    await expect(runWithFailure(refusal)).rejects.toBe(refusal);
  });
});
