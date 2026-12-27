import 'server-only';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import type { ImportActionError } from '../../model/import-result';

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

export const prepareImportErrorState = (error: unknown): ImportActionError => {
  if (!(error instanceof AppError)) {
    throw error;
  }

  if (error.statusCode === HTTP_STATUS_CODE.PayloadTooLarge) {
    return { status: 'error', code: 'fileTooLarge' };
  }

  const rowErrorList = getRowErrorList(error.details);

  if (rowErrorList === undefined) {
    return { status: 'error', code: error.code };
  }

  return {
    status: 'error',
    code: error.code,
    rowErrorList,
    rowErrorCount: getRowErrorCount(error.details),
  };
};
