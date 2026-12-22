import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { exportTransactions } from './export-transactions';

vi.mock('@supertool/app-shell/src/composition/create-server-ports', () => ({
  createServerPorts: async () => PORTS,
}));

const exportFile = vi.fn<BackendApi['transactions']['export']>();
const PORTS = createFakeServerPorts({ backendApi: { transactions: { export: exportFile } } });

const CSV_TYPE = 'text/csv; charset=utf-8';
const BYTE_ORDER_MARK = '\uFEFF';

describe('exportTransactions', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('passes the query to the backend api', async () => {
    exportFile.mockResolvedValue({ content: new Blob(['csv-body']), fileName: undefined });
    const query = { format: 'csv', dateFrom: '2025-02-01', dateTo: '2025-02-28' } as const;

    await exportTransactions(query);

    expect(exportFile).toHaveBeenCalledExactlyOnceWith(query);
  });

  it('returns the content, the file name and the MIME type of the file', async () => {
    exportFile.mockResolvedValue({
      content: new Blob(['csv-body'], { type: CSV_TYPE }),
      fileName: 'transactions-2025-02-01_2025-02-28.csv',
    });

    expect(await exportTransactions({ format: 'csv' })).toEqual({
      status: 'success',
      content: 'csv-body',
      fileName: 'transactions-2025-02-01_2025-02-28.csv',
      mimeType: CSV_TYPE,
    });
  });

  it('keeps the byte order mark that the API puts in front of a CSV file', async () => {
    exportFile.mockResolvedValue({
      content: new Blob([`${BYTE_ORDER_MARK}Дата,Сума`], { type: CSV_TYPE }),
      fileName: undefined,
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
      exportFile.mockResolvedValue({ content: new Blob(['[]']), fileName: undefined });

      expect(await exportTransactions({ format })).toEqual({
        status: 'success',
        content: '[]',
        fileName,
        mimeType,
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
