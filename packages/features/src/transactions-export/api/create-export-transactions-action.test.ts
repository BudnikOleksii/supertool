import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createExportTransactionsAction } from './create-export-transactions-action';

vi.mock('server-only', () => ({}));

const exportFile = vi.fn<BackendApi['transactions']['export']>();
const exportTransactions = createExportTransactionsAction(
  createFakeServerPorts({ backendApi: { transactions: { export: exportFile } } }),
);

const CSV_TYPE = 'text/csv; charset=utf-8';
const BYTE_ORDER_MARK = '\uFEFF';

describe('createExportTransactionsAction', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('passes the query to the backend api', async () => {
    exportFile.mockResolvedValue({
      content: new Blob(['csv-body']),
      fileName: undefined,
      isTruncated: false,
    });
    const query = { format: 'csv', dateFrom: '2025-02-01', dateTo: '2025-02-28' } as const;

    await exportTransactions(query);

    expect(exportFile).toHaveBeenCalledExactlyOnceWith(query);
  });

  it('returns the content, the file name and the MIME type of the file', async () => {
    exportFile.mockResolvedValue({
      content: new Blob(['csv-body'], { type: CSV_TYPE }),
      fileName: 'transactions-2025-02-01_2025-02-28.csv',
      isTruncated: false,
    });

    expect(await exportTransactions({ format: 'csv' })).toEqual({
      status: 'success',
      content: 'csv-body',
      fileName: 'transactions-2025-02-01_2025-02-28.csv',
      mimeType: CSV_TYPE,
      isTruncated: false,
    });
  });

  it('keeps the file and says that the API cut it', async () => {
    exportFile.mockResolvedValue({
      content: new Blob(['csv-body']),
      fileName: undefined,
      isTruncated: true,
    });

    expect(await exportTransactions({ format: 'csv' })).toMatchObject({
      status: 'success',
      content: 'csv-body',
      isTruncated: true,
    });
  });

  it('keeps the byte order mark that the API puts in front of a CSV file', async () => {
    exportFile.mockResolvedValue({
      content: new Blob([`${BYTE_ORDER_MARK}Дата,Сума`], { type: CSV_TYPE }),
      fileName: undefined,
      isTruncated: false,
    });

    expect(await exportTransactions({ format: 'csv' })).toMatchObject({
      content: `${BYTE_ORDER_MARK}Дата,Сума`,
    });
  });

  it.each([
    ['csv', 'transactions.csv', 'text/csv;charset=utf-8'],
    ['json', 'transactions.json', 'application/json;charset=utf-8'],
  ] as const)(
    'falls back to a default file name and MIME type for %s',
    async (format, fileName, mimeType) => {
      exportFile.mockResolvedValue({
        content: new Blob(['[]']),
        fileName: undefined,
        isTruncated: false,
      });

      expect(await exportTransactions({ format })).toEqual({
        status: 'success',
        content: '[]',
        fileName,
        mimeType,
        isTruncated: false,
      });
    },
  );

  it.each([
    ['an API error', ErrorCode.ValidationError],
    ['an unexpected failure', UNKNOWN_ERROR_CODE],
  ] as const)('returns only the code of %s', async (_name, code) => {
    exportFile.mockRejectedValue(new AppError({ code, message: 'connect ECONNREFUSED' }));

    expect(await exportTransactions({ format: 'csv' })).toStrictEqual({ status: 'error', code });
  });
});
