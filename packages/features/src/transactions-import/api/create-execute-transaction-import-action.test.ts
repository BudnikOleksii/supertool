import { afterEach, describe, expect, it, vi } from 'vitest';

import { TRANSACTION_IMPORT_MAX_FILE_SIZE_BYTES } from '@supertool/config/src/api-limits/transaction-import';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createExecuteTransactionImportAction } from './create-execute-transaction-import-action';

const { revalidatePath } = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('server-only', () => ({}));

const importExecute = vi.fn<BackendApi['transactions']['importExecute']>();
const executeTransactionImport = createExecuteTransactionImportAction(
  createFakeServerPorts({ backendApi: { transactions: { importExecute } } }),
);

const SINGLE_BYTE = 1;

const TYPE_ROW_ERROR = {
  rowNumber: 1,
  reason: 'INVALID_TYPE',
  message: 'Row 1: "Type" must be "Expense" or "Income"',
};
const AMOUNT_ROW_ERROR = {
  rowNumber: 2,
  reason: 'INVALID_AMOUNT',
  message: 'Row 2: "Amount" must be a number greater than 0 after rounding to two decimal places',
};
const NOTE_MESSAGE = 'Row 1: "Note" is too long';

const PREVIEW_TOKEN = 'preview-token';

const prepareFormDataWithFile = (file: File): FormData => {
  const formData = new FormData();

  formData.append('file', file);

  return formData;
};

const prepareImportFormData = (
  file: File,
  previewToken: string | File = PREVIEW_TOKEN,
): FormData => {
  const formData = prepareFormDataWithFile(file);

  formData.append('previewToken', previewToken);

  return formData;
};

const IMPORT_REPORT = {
  inserted: 5,
  skippedDuplicates: 2,
  topLevelCategoriesCreated: 1,
  childCategoriesCreated: 3,
  nearDuplicateClusterList: [],
};

describe('createExecuteTransactionImportAction', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('returns a validation error when the form data has no file', async () => {
    const actual = await executeTransactionImport(new FormData());

    expect(actual).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(importExecute).not.toHaveBeenCalled();
  });

  it('rejects an oversize file before calling the API', async () => {
    const oversizeFile = new File(
      ['a'.repeat(TRANSACTION_IMPORT_MAX_FILE_SIZE_BYTES + SINGLE_BYTE)],
      'over.json',
    );

    const actual = await executeTransactionImport(prepareImportFormData(oversizeFile));

    expect(actual).toEqual({ status: 'error', code: 'fileTooLarge' });
    expect(importExecute).not.toHaveBeenCalled();
  });

  it.each([
    ['has no preview token', prepareFormDataWithFile(new File(['[]'], 'transactions.json'))],
    [
      'has a file in place of the preview token',
      prepareImportFormData(
        new File(['[]'], 'transactions.json'),
        new File([PREVIEW_TOKEN], 'token.txt'),
      ),
    ],
  ])('returns a validation error when the form data %s', async (_name, formData) => {
    const actual = await executeTransactionImport(formData);

    expect(actual).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(importExecute).not.toHaveBeenCalled();
  });

  it('sends the file with the token of its preview', async () => {
    importExecute.mockResolvedValue(IMPORT_REPORT);

    await executeTransactionImport(prepareImportFormData(new File(['[]'], 'transactions.json')));

    expect(importExecute).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ name: 'transactions.json' }),
      PREVIEW_TOKEN,
    );
  });

  it('returns the report and revalidates the affected routes on success', async () => {
    importExecute.mockResolvedValue(IMPORT_REPORT);

    const actual = await executeTransactionImport(
      prepareImportFormData(new File(['[]'], 'transactions.json')),
    );

    expect(actual).toEqual({ status: 'success', report: IMPORT_REPORT });
    expect(revalidatePath).toHaveBeenCalledWith('/transactions');
    expect(revalidatePath).toHaveBeenCalledWith('/dashboard');
    expect(revalidatePath).toHaveBeenCalledWith('/categories');
  });

  it('maps a 413 response to fileTooLarge and does not revalidate', async () => {
    importExecute.mockRejectedValue(
      new AppError({
        code: ErrorCode.InternalError,
        message: 'Payload Too Large',
        statusCode: HTTP_STATUS_CODE.PayloadTooLarge,
      }),
    );

    const actual = await executeTransactionImport(
      prepareImportFormData(new File(['[]'], 'transactions.json')),
    );

    expect(actual).toEqual({ status: 'error', code: 'fileTooLarge' });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('passes the list and the total of the errors through', async () => {
    importExecute.mockRejectedValue(
      new AppError({
        code: ErrorCode.ValidationError,
        message: 'Import validation failed',
        statusCode: HTTP_STATUS_CODE.BadRequest,
        details: { rowErrorList: [TYPE_ROW_ERROR, AMOUNT_ROW_ERROR], rowErrorCount: 60 },
      }),
    );

    const actual = await executeTransactionImport(
      prepareImportFormData(new File(['[]'], 'transactions.json')),
    );

    expect(actual).toEqual({
      status: 'error',
      code: 'VALIDATION_ERROR',
      rowErrorList: [TYPE_ROW_ERROR, AMOUNT_ROW_ERROR],
      rowErrorCount: 60,
    });
  });

  it('maps an API error code without revalidating', async () => {
    importExecute.mockRejectedValue(
      new AppError({
        code: ErrorCode.Unauthorized,
        message: 'Unauthorized',
        statusCode: HTTP_STATUS_CODE.Unauthorized,
      }),
    );

    const actual = await executeTransactionImport(
      prepareImportFormData(new File(['[]'], 'transactions.json')),
    );

    expect(actual).toEqual({ status: 'error', code: 'UNAUTHORIZED' });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe('createExecuteTransactionImportAction: the reason of a refusal', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    ['the reason of a file without transactions', { reason: 'NO_TRANSACTIONS' }, 'NO_TRANSACTIONS'],
    ['the reason of a broken JSON file', { reason: 'INVALID_JSON' }, 'INVALID_JSON'],
    ['the reason of a JSON file without a list', { reason: 'NOT_A_LIST' }, 'NOT_A_LIST'],
    ['the reason of a broken CSV file', { reason: 'INVALID_CSV' }, 'INVALID_CSV'],
    ['the reason of a file with too many rows', { reason: 'TOO_MANY_ROWS' }, 'TOO_MANY_ROWS'],
    [
      'the code for missing columns without names',
      { reason: 'MISSING_COLUMNS' },
      'VALIDATION_ERROR',
    ],
    [
      'the code for missing columns with an empty list',
      { reason: 'MISSING_COLUMNS', missingColumnList: [] },
      'VALIDATION_ERROR',
    ],
    [
      'the code for missing columns that are not a list',
      { reason: 'MISSING_COLUMNS', missingColumnList: 'Type' },
      'VALIDATION_ERROR',
    ],
    [
      'the code for missing columns that are not texts',
      { reason: 'MISSING_COLUMNS', missingColumnList: ['Type', null] },
      'VALIDATION_ERROR',
    ],
    ['the code for an unknown reason', { reason: 'OTHER_REASON' }, 'VALIDATION_ERROR'],
    [
      'the code for a reason that is not a text',
      { reason: ['NO_TRANSACTIONS'] },
      'VALIDATION_ERROR',
    ],
    ['the code for details that are null', null, 'VALIDATION_ERROR'],
  ])('returns %s', async (_name, details, expectedCode) => {
    importExecute.mockRejectedValue(
      new AppError({
        code: ErrorCode.ValidationError,
        message: 'File contains no transaction rows',
        statusCode: HTTP_STATUS_CODE.BadRequest,
        details,
      }),
    );

    const actual = await executeTransactionImport(
      prepareImportFormData(new File(['[]'], 'transactions.json')),
    );

    expect(actual).toEqual({ status: 'error', code: expectedCode });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('returns the names of the missing columns with their reason', async () => {
    importExecute.mockRejectedValue(
      new AppError({
        code: ErrorCode.ValidationError,
        message: 'Missing required CSV headers: Type, Amount',
        statusCode: HTTP_STATUS_CODE.BadRequest,
        details: { reason: 'MISSING_COLUMNS', missingColumnList: ['Type', 'Amount'] },
      }),
    );

    const actual = await executeTransactionImport(
      prepareImportFormData(new File(['[]'], 'transactions.json')),
    );

    expect(actual).toEqual({
      status: 'error',
      code: 'MISSING_COLUMNS',
      missingColumnList: ['Type', 'Amount'],
    });
  });
});

const getRefusedState = async (rowErrorList: unknown): Promise<unknown> => {
  importExecute.mockRejectedValue(
    new AppError({
      code: ErrorCode.ValidationError,
      message: 'Import validation failed',
      statusCode: HTTP_STATUS_CODE.BadRequest,
      details: { rowErrorList, rowErrorCount: 60 },
    }),
  );

  return executeTransactionImport(prepareImportFormData(new File(['[]'], 'transactions.json')));
};

describe('createExecuteTransactionImportAction: the errors of rows', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    ['with an unknown reason', { rowNumber: 1, reason: 'INVALID_NOTE', message: NOTE_MESSAGE }],
    ['without a reason', { rowNumber: 1, message: NOTE_MESSAGE }],
    [
      'whose reason is the name of an object property',
      { rowNumber: 1, reason: 'constructor', message: NOTE_MESSAGE },
    ],
    [
      'whose row number is no number',
      { rowNumber: '1', reason: 'INVALID_TYPE', message: NOTE_MESSAGE },
    ],
    ['without a row number', { reason: 'INVALID_TYPE', message: NOTE_MESSAGE }],
  ])('keeps only the message of an error %s', async (_name, rowError) => {
    const actual = await getRefusedState([TYPE_ROW_ERROR, rowError, AMOUNT_ROW_ERROR]);

    expect(actual).toEqual({
      status: 'error',
      code: 'VALIDATION_ERROR',
      rowErrorList: [TYPE_ROW_ERROR, { message: NOTE_MESSAGE }, AMOUNT_ROW_ERROR],
      rowErrorCount: 60,
    });
  });

  it.each([
    ['is no list', TYPE_ROW_ERROR],
    ['has a text in place of an error', [TYPE_ROW_ERROR, 'Row 2: amount is invalid']],
    ['has null in place of an error', [TYPE_ROW_ERROR, null]],
    ['has an error without a message', [TYPE_ROW_ERROR, { rowNumber: 2, reason: 'INVALID_TYPE' }]],
    [
      'has an error whose message is no text',
      [TYPE_ROW_ERROR, { rowNumber: 2, reason: 'INVALID_TYPE', message: 7 }],
    ],
  ])('ignores a list that %s', async (_name, rowErrorList) => {
    const actual = await getRefusedState(rowErrorList);

    expect(actual).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
  });
});
