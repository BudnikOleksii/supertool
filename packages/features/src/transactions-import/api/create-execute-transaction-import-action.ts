import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';

import type { ExecuteTransactionImportState, ImportActionError } from '../model/import-result';

import { getCheckedImportFile } from './import-file/get-checked-import-file';
import { prepareImportErrorState } from './import-file/prepare-import-error-state';

type CheckedImportRequest =
  | { ok: true; file: File; previewToken: string }
  | { ok: false; state: ImportActionError };

const getCheckedImportRequest = (formData: FormData): CheckedImportRequest => {
  const checked = getCheckedImportFile(formData);

  if (!checked.ok) {
    return checked;
  }

  const previewToken = formData.get('previewToken');

  if (typeof previewToken !== 'string') {
    return { ok: false, state: { status: 'error', code: ErrorCode.ValidationError } };
  }

  return { ok: true, file: checked.file, previewToken };
};

export const createExecuteTransactionImportAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async (formData: FormData): Promise<ExecuteTransactionImportState> => {
    const checked = getCheckedImportRequest(formData);

    if (!checked.ok) {
      return checked.state;
    }

    try {
      const report = await backendApi.transactions.importExecute(
        checked.file,
        checked.previewToken,
      );

      revalidatePath(ROUTES.transactions);
      revalidatePath(ROUTES.dashboard);
      revalidatePath(ROUTES.categories);

      return { status: 'success', report };
    } catch (error) {
      return prepareImportErrorState(error);
    }
  };

export type ExecuteTransactionImportAction = ReturnType<
  typeof createExecuteTransactionImportAction
>;
