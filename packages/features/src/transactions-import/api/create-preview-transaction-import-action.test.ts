import { afterEach, describe, expect, it, vi } from 'vitest';

import { TRANSACTION_IMPORT_MAX_FILE_SIZE_BYTES } from '@supertool/config/src/api-limits/transaction-import';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createPreviewTransactionImportAction } from './create-preview-transaction-import-action';

vi.mock('server-only', () => ({}));

const importPreview = vi.fn<BackendApi['transactions']['importPreview']>();
const previewTransactionImport = createPreviewTransactionImportAction(
  createFakeServerPorts({ backendApi: { transactions: { importPreview } } }),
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

const prepareFormDataWithFile = (file: File): FormData => {
  const formData = new FormData();

  formData.append('file', file);

  return formData;
};

const PREVIEW_RESPONSE = {
  totalRows: 3,
  newRows: 2,
  duplicateRows: 1,
  topLevelCategoriesToCreateList: ['Food'],
  childCategoriesToCreateList: ['Food > Groceries'],
  nearDuplicateClusterList: [],
  previewToken: 'preview-token',
};

describe('createPreviewTransactionImportAction', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('returns a validation error when the form data has no file', async () => {
    const actual = await previewTransactionImport(new FormData());

    expect(actual).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(importPreview).not.toHaveBeenCalled();
  });

  it('rejects an oversize file before calling the API', async () => {
    const oversizeFile = new File(
      ['a'.repeat(TRANSACTION_IMPORT_MAX_FILE_SIZE_BYTES + SINGLE_BYTE)],
      'over.json',
    );

    const actual = await previewTransactionImport(prepareFormDataWithFile(oversizeFile));

    expect(actual).toEqual({ status: 'error', code: 'fileTooLarge' });
    expect(importPreview).not.toHaveBeenCalled();
  });

  it('returns the preview payload on success', async () => {
    importPreview.mockResolvedValue(PREVIEW_RESPONSE);

    const actual = await previewTransactionImport(
      prepareFormDataWithFile(new File(['[]'], 'transactions.json')),
    );

    expect(actual).toEqual({ status: 'success', preview: PREVIEW_RESPONSE });
  });

  it('passes rowErrorList through on a validation failure', async () => {
    importPreview.mockRejectedValue(
      new AppError({
        code: ErrorCode.ValidationError,
        message: 'Import validation failed',
        statusCode: HTTP_STATUS_CODE.BadRequest,
        details: { rowErrorList: [TYPE_ROW_ERROR, AMOUNT_ROW_ERROR] },
      }),
    );

    const actual = await previewTransactionImport(
      prepareFormDataWithFile(new File(['[]'], 'transactions.json')),
    );

    expect(actual).toEqual({
      status: 'error',
      code: 'VALIDATION_ERROR',
      rowErrorList: [TYPE_ROW_ERROR, AMOUNT_ROW_ERROR],
    });
  });

  it('passes the total of the errors through next to the list', async () => {
    importPreview.mockRejectedValue(
      new AppError({
        code: ErrorCode.ValidationError,
        message: 'Import validation failed',
        statusCode: HTTP_STATUS_CODE.BadRequest,
        details: { rowErrorList: [TYPE_ROW_ERROR], rowErrorCount: 60 },
      }),
    );

    const actual = await previewTransactionImport(
      prepareFormDataWithFile(new File(['[]'], 'transactions.json')),
    );

    expect(actual).toEqual({
      status: 'error',
      code: 'VALIDATION_ERROR',
      rowErrorList: [TYPE_ROW_ERROR],
      rowErrorCount: 60,
    });
  });

  it('leaves out a total that is not a number', async () => {
    importPreview.mockRejectedValue(
      new AppError({
        code: ErrorCode.ValidationError,
        message: 'Import validation failed',
        statusCode: HTTP_STATUS_CODE.BadRequest,
        details: { rowErrorList: [TYPE_ROW_ERROR], rowErrorCount: '60' },
      }),
    );

    const actual = await previewTransactionImport(
      prepareFormDataWithFile(new File(['[]'], 'transactions.json')),
    );

    expect(actual).toEqual({
      status: 'error',
      code: 'VALIDATION_ERROR',
      rowErrorList: [TYPE_ROW_ERROR],
    });
  });

  it('maps a 413 response to fileTooLarge by status, not by body code', async () => {
    importPreview.mockRejectedValue(
      new AppError({
        code: ErrorCode.InternalError,
        message: 'Payload Too Large',
        statusCode: HTTP_STATUS_CODE.PayloadTooLarge,
      }),
    );

    const actual = await previewTransactionImport(
      prepareFormDataWithFile(new File(['[]'], 'transactions.json')),
    );

    expect(actual).toEqual({ status: 'error', code: 'fileTooLarge' });
  });

  it('returns UNKNOWN for an unexpected failure', async () => {
    importPreview.mockRejectedValue(
      new AppError({ code: UNKNOWN_ERROR_CODE, message: 'The API request failed' }),
    );

    const actual = await previewTransactionImport(
      prepareFormDataWithFile(new File(['[]'], 'transactions.json')),
    );

    expect(actual).toEqual({ status: 'error', code: 'UNKNOWN' });
  });
});

describe('createPreviewTransactionImportAction: the reason of a refusal', () => {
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
    importPreview.mockRejectedValue(
      new AppError({
        code: ErrorCode.ValidationError,
        message: 'File contains no transaction rows',
        statusCode: HTTP_STATUS_CODE.BadRequest,
        details,
      }),
    );

    const actual = await previewTransactionImport(
      prepareFormDataWithFile(new File(['[]'], 'transactions.json')),
    );

    expect(actual).toEqual({ status: 'error', code: expectedCode });
  });

  it('returns the names of the missing columns with their reason', async () => {
    importPreview.mockRejectedValue(
      new AppError({
        code: ErrorCode.ValidationError,
        message: 'Missing required CSV headers: Type, Amount',
        statusCode: HTTP_STATUS_CODE.BadRequest,
        details: { reason: 'MISSING_COLUMNS', missingColumnList: ['Type', 'Amount'] },
      }),
    );

    const actual = await previewTransactionImport(
      prepareFormDataWithFile(new File(['[]'], 'transactions.json')),
    );

    expect(actual).toEqual({
      status: 'error',
      code: 'MISSING_COLUMNS',
      missingColumnList: ['Type', 'Amount'],
    });
  });
});

const getRefusedState = async (rowErrorList: unknown): Promise<unknown> => {
  importPreview.mockRejectedValue(
    new AppError({
      code: ErrorCode.ValidationError,
      message: 'Import validation failed',
      statusCode: HTTP_STATUS_CODE.BadRequest,
      details: { rowErrorList, rowErrorCount: 60 },
    }),
  );

  return previewTransactionImport(prepareFormDataWithFile(new File(['[]'], 'transactions.json')));
};

describe('createPreviewTransactionImportAction: the errors of rows', () => {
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
