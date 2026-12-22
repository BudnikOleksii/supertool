'use server';

import { createServerPorts } from '@supertool/app-shell/src/composition/create-server-ports';
import type { TransactionExportFormat } from '@supertool/config/src/api-limits/transaction-export';
import type { TransactionExportQuery } from '@supertool/core/src/ports/backend-api';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { ExportTransactionsState } from '../types/transaction-export';

const FALLBACK_MIME_TYPE: Readonly<Record<TransactionExportFormat, string>> = {
  csv: 'text/csv;charset=utf-8',
  json: 'application/json;charset=utf-8',
};

const FALLBACK_FILE_NAME: Readonly<Record<TransactionExportFormat, string>> = {
  csv: 'transactions.csv',
  json: 'transactions.json',
};

const readTextWithByteOrderMark = async (content: Blob): Promise<string> =>
  new TextDecoder('utf-8', { ignoreBOM: true }).decode(await content.arrayBuffer());

export const exportTransactions = async (
  query: TransactionExportQuery,
): Promise<ExportTransactionsState> => {
  try {
    const { backendApi } = await createServerPorts();
    const { content, fileName } = await backendApi.transactions.export(query);

    return {
      status: 'success',
      content: await readTextWithByteOrderMark(content),
      fileName: fileName ?? FALLBACK_FILE_NAME[query.format],
      mimeType: content.type === '' ? FALLBACK_MIME_TYPE[query.format] : content.type,
    };
  } catch (error) {
    return { status: 'error', code: toActionState(error).code };
  }
};
