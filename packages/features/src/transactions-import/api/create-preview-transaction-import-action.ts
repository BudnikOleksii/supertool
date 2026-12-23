import 'server-only';
import type { ServerPorts } from '@supertool/core/src/ports/registry';

import type { PreviewTransactionImportState } from '../model/import-result';

import { getCheckedImportFile } from './import-file/get-checked-import-file';
import { prepareImportErrorState } from './import-file/prepare-import-error-state';

export const createPreviewTransactionImportAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async (formData: FormData): Promise<PreviewTransactionImportState> => {
    const checked = getCheckedImportFile(formData);

    if (!checked.ok) {
      return checked.state;
    }

    try {
      const preview = await backendApi.transactions.importPreview(checked.file);

      return { status: 'success', preview };
    } catch (error) {
      return prepareImportErrorState(error);
    }
  };

export type PreviewTransactionImportAction = ReturnType<
  typeof createPreviewTransactionImportAction
>;
