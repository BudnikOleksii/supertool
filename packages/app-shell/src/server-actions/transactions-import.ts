'use server';

import { createExecuteTransactionImportAction } from '@supertool/features/src/transactions-import/api/create-execute-transaction-import-action';
import { createPreviewTransactionImportAction } from '@supertool/features/src/transactions-import/api/create-preview-transaction-import-action';
import type {
  ExecuteTransactionImportState,
  PreviewTransactionImportState,
} from '@supertool/features/src/transactions-import/model/import-result';

import { createServerPorts } from '../composition/create-server-ports';

export const previewTransactionImport = async (
  formData: FormData,
): Promise<PreviewTransactionImportState> =>
  createPreviewTransactionImportAction(await createServerPorts())(formData);

export const executeTransactionImport = async (
  formData: FormData,
): Promise<ExecuteTransactionImportState> =>
  createExecuteTransactionImportAction(await createServerPorts())(formData);
