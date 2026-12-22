'use server';

import { createServerPorts } from '@supertool/app-shell/src/composition/create-server-ports';

import type { PreviewTransactionImportState } from '../types/transaction-import';

import { getCheckedImportFile } from '../utils/transaction-import/get-checked-import-file';
import { prepareImportErrorState } from '../utils/transaction-import/prepare-import-error-state';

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
