'use server';

import { createServerPorts } from '@supertool/app-shell/src/composition/create-server-ports';

import type { ExecuteTransactionImportState } from '../types/transaction-import';

import { getCheckedImportFile } from '../utils/transaction-import/get-checked-import-file';
import { prepareImportErrorState } from '../utils/transaction-import/prepare-import-error-state';
import { revalidateImportTargets } from '../utils/transaction-import/revalidate-import-targets';

export const executeTransactionImport = async (
  formData: FormData,
): Promise<ExecuteTransactionImportState> => {
  const checked = getCheckedImportFile(formData);

  if (!checked.ok) {
    return checked.state;
  }

  try {
    const { backendApi } = await createServerPorts();
    const report = await backendApi.transactions.importExecute(checked.file);

    revalidateImportTargets();

    return { status: 'success', report };
  } catch (error) {
    return prepareImportErrorState(error);
  }
};
