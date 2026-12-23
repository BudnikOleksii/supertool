'use server';

import { createServerPorts } from '@supertool/app-shell/src/composition/create-server-ports';
import { getCheckedImportFile } from '@supertool/features/src/transactions-import/api/get-checked-import-file';
import { prepareImportErrorState } from '@supertool/features/src/transactions-import/api/prepare-import-error-state';
import { revalidateImportTargets } from '@supertool/features/src/transactions-import/api/revalidate-import-targets';
import type { ExecuteTransactionImportState } from '@supertool/features/src/transactions-import/model/import-result';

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
