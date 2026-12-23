import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';

import type { ExecuteTransactionImportState } from '../model/import-result';

import { getCheckedImportFile } from './import-file/get-checked-import-file';
import { prepareImportErrorState } from './import-file/prepare-import-error-state';

export const createExecuteTransactionImportAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async (formData: FormData): Promise<ExecuteTransactionImportState> => {
    const checked = getCheckedImportFile(formData);

    if (!checked.ok) {
      return checked.state;
    }

    try {
      const report = await backendApi.transactions.importExecute(checked.file);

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
