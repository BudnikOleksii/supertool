import { afterEach, describe, expect, it, vi } from 'vitest';

import { MAX_BULK_DELETE_IDS } from '@supertool/config/src/api-limits/transaction-bulk';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { bulkDeleteTransactions } from './create-bulk-delete-transactions-action';

const { revalidatePath } = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('@supertool/app-shell/src/composition/create-server-ports', () => ({
  createServerPorts: async () => PORTS,
}));

const bulkDelete = vi.fn<BackendApi['transactions']['bulkDelete']>();
const PORTS = createFakeServerPorts({ backendApi: { transactions: { bulkDelete } } });

const OVER_CAP_EXTRA = 1;

const buildIdList = (size: number): string[] =>
  Array.from({ length: size }, (_value, index) => `id-${String(index)}`);

describe('bulkDeleteTransactions', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('deletes and revalidates the by-date route on success', async () => {
    bulkDelete.mockResolvedValue({ deletedCount: 2, failedList: [] });

    const result = await bulkDeleteTransactions({ idList: ['a', 'b'], view: { kind: 'byDate' } });

    expect(result).toEqual({ status: 'success', deletedCount: 2, failedList: [] });
    expect(bulkDelete).toHaveBeenCalledWith({ idList: ['a', 'b'] });
    expect(revalidatePath).toHaveBeenCalledWith('/transactions');
  });

  it('revalidates the by-category detail route on success', async () => {
    bulkDelete.mockResolvedValue({ deletedCount: 1, failedList: [] });

    await bulkDeleteTransactions({
      idList: ['a'],
      view: { kind: 'byCategory', categoryId: 'cat-1' },
    });

    expect(revalidatePath).toHaveBeenCalledWith('/transactions/by-category/cat-1');
  });

  it('returns the failed list on a partial result and still revalidates', async () => {
    bulkDelete.mockResolvedValue({
      deletedCount: 1,
      failedList: [{ id: 'b', reason: 'NOT_FOUND' }],
    });

    const result = await bulkDeleteTransactions({ idList: ['a', 'b'], view: { kind: 'byDate' } });

    expect(result).toEqual({
      status: 'success',
      deletedCount: 1,
      failedList: [{ id: 'b', reason: 'NOT_FOUND' }],
    });
    expect(revalidatePath).toHaveBeenCalledWith('/transactions');
  });

  it('does not revalidate when nothing was deleted', async () => {
    bulkDelete.mockResolvedValue({
      deletedCount: 0,
      failedList: [{ id: 'a', reason: 'NOT_FOUND' }],
    });

    await bulkDeleteTransactions({ idList: ['a'], view: { kind: 'byDate' } });

    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('maps an API error to an error result without calling revalidate', async () => {
    bulkDelete.mockRejectedValue(
      new AppError({ code: ErrorCode.Unauthorized, message: 'Session expired' }),
    );

    const result = await bulkDeleteTransactions({ idList: ['a'], view: { kind: 'byDate' } });

    expect(result).toEqual({ status: 'error', code: 'UNAUTHORIZED', message: 'Session expired' });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('rejects an over-cap list before calling the API', async () => {
    const result = await bulkDeleteTransactions({
      idList: buildIdList(MAX_BULK_DELETE_IDS + OVER_CAP_EXTRA),
      view: { kind: 'byDate' },
    });

    expect(result).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(bulkDelete).not.toHaveBeenCalled();
  });

  it('rejects an empty list before calling the API', async () => {
    const result = await bulkDeleteTransactions({ idList: [], view: { kind: 'byDate' } });

    expect(result).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(bulkDelete).not.toHaveBeenCalled();
  });
});
