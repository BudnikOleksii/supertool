'use server';

import type { TransactionExportQuery } from '@supertool/core/src/ports/backend-api';
import { createExportTransactionsAction } from '@supertool/features/src/transactions-export/api/create-export-transactions-action';
import type { ExportResult } from '@supertool/features/src/transactions-export/model/export-result';

import { createServerPorts } from '../composition/create-server-ports';

export const exportTransactions = async (query: TransactionExportQuery): Promise<ExportResult> =>
  createExportTransactionsAction(await createServerPorts())(query);
