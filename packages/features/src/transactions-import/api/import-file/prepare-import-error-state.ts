import 'server-only';
import { TRANSACTION_IMPORT_REFUSAL_REASON } from '@supertool/config/src/api-limits/transaction-import';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';
import { parseRefusalReason } from '@supertool/core/src/app-error/parse-refusal-reason';

import type { ImportActionError } from '../../model/import-result';

const EMPTY_LIST_LENGTH = 0;
const REFUSAL_REASON_LIST = Object.values(TRANSACTION_IMPORT_REFUSAL_REASON);

const checkIsStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const getRowErrorList = (details: unknown): string[] | undefined => {
  if (typeof details !== 'object' || details === null || !('rowErrorList' in details)) {
    return undefined;
  }

  return checkIsStringList(details.rowErrorList) ? details.rowErrorList : undefined;
};

const getRowErrorCount = (details: unknown): number | undefined => {
  if (typeof details !== 'object' || details === null || !('rowErrorCount' in details)) {
    return undefined;
  }

  return typeof details.rowErrorCount === 'number' ? details.rowErrorCount : undefined;
};

const getMissingColumnList = (details: unknown): string[] | undefined => {
  if (typeof details !== 'object' || details === null || !('missingColumnList' in details)) {
    return undefined;
  }

  const { missingColumnList } = details;

  return checkIsStringList(missingColumnList) && missingColumnList.length > EMPTY_LIST_LENGTH
    ? missingColumnList
    : undefined;
};

const prepareMissingColumnsState = (error: AppError): ImportActionError => {
  const missingColumnList = getMissingColumnList(error.details);

  return missingColumnList === undefined
    ? { status: 'error', code: error.code }
    : {
        status: 'error',
        code: TRANSACTION_IMPORT_REFUSAL_REASON.missingColumns,
        missingColumnList,
      };
};

const prepareRefusalState = (error: AppError): ImportActionError => {
  const reason = parseRefusalReason(error, REFUSAL_REASON_LIST);

  if (reason === TRANSACTION_IMPORT_REFUSAL_REASON.missingColumns) {
    return prepareMissingColumnsState(error);
  }

  const code = reason ?? error.code;
  const rowErrorList = getRowErrorList(error.details);

  if (rowErrorList === undefined) {
    return { status: 'error', code };
  }

  return {
    status: 'error',
    code,
    rowErrorList,
    rowErrorCount: getRowErrorCount(error.details),
  };
};

export const prepareImportErrorState = (error: unknown): ImportActionError => {
  if (!(error instanceof AppError)) {
    throw error;
  }

  return error.statusCode === HTTP_STATUS_CODE.PayloadTooLarge
    ? { status: 'error', code: 'fileTooLarge' }
    : prepareRefusalState(error);
};
