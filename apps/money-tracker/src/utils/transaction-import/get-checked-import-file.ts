import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import type { ImportActionError } from '../../types/transaction-import';

import { checkImportFile } from './check-import-file';
import { getImportFile } from './get-import-file';

export type CheckedImportFileResult =
  | { ok: true; file: File }
  | { ok: false; state: ImportActionError };

export const getCheckedImportFile = (formData: FormData): CheckedImportFileResult => {
  const file = getImportFile(formData);

  if (!file) {
    return { ok: false, state: { status: 'error', code: ErrorCode.ValidationError } };
  }

  const checkResult = checkImportFile(file);

  if (!checkResult.ok) {
    return { ok: false, state: { status: 'error', code: checkResult.errorKey } };
  }

  return { ok: true, file };
};
