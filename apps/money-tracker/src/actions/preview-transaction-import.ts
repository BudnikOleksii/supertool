'use server';

import { createServerPorts } from '@supertool/app-shell/src/composition/create-server-ports';
import { getCheckedImportFile } from '@supertool/features/src/transactions-import/api/get-checked-import-file';
import { prepareImportErrorState } from '@supertool/features/src/transactions-import/api/prepare-import-error-state';
import type { PreviewTransactionImportState } from '@supertool/features/src/transactions-import/model/import-result';

export const previewTransactionImport = async (
  formData: FormData,
): Promise<PreviewTransactionImportState> => {
  const checked = getCheckedImportFile(formData);

  if (!checked.ok) {
    return checked.state;
  }

  try {
    const { backendApi } = await createServerPorts();
    const preview = await backendApi.transactions.importPreview(checked.file);

    return { status: 'success', preview };
  } catch (error) {
    return prepareImportErrorState(error);
  }
};
