import 'server-only';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import type { ImportActionError } from '../../model/import-result';

import { checkImportFile } from '../../model/check-import-file';

export type CheckedImportFileResult =
  | { ok: true; file: File }
  | { ok: false; state: ImportActionError };

export const getCheckedImportFile = (formData: FormData): CheckedImportFileResult => {
  const file = formData.get('file');

  if (!(file instanceof File)) {
    return { ok: false, state: { status: 'error', code: ErrorCode.ValidationError } };
  }

  const checkResult = checkImportFile(file);

  if (!checkResult.ok) {
    return { ok: false, state: { status: 'error', code: checkResult.errorKey } };
  }

  return { ok: true, file };
};
