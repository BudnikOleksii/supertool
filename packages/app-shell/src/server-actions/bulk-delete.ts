'use server';

import type { BulkDeleteRecurringTransactionsInput } from '@supertool/features/src/bulk-delete/api/create-bulk-delete-recurring-transactions-action';
import { createBulkDeleteRecurringTransactionsAction } from '@supertool/features/src/bulk-delete/api/create-bulk-delete-recurring-transactions-action';
import type { BulkDeleteTransactionsInput } from '@supertool/features/src/bulk-delete/api/create-bulk-delete-transactions-action';
import { createBulkDeleteTransactionsAction } from '@supertool/features/src/bulk-delete/api/create-bulk-delete-transactions-action';
import type { BulkDeleteResult } from '@supertool/features/src/bulk-delete/model/bulk-delete-result';

import { createServerPorts } from '../composition/create-server-ports';

export const bulkDeleteTransactions = async (
  input: BulkDeleteTransactionsInput,
): Promise<BulkDeleteResult> =>
  createBulkDeleteTransactionsAction(await createServerPorts())(input);

export const bulkDeleteRecurringTransactions = async (
  input: BulkDeleteRecurringTransactionsInput,
): Promise<BulkDeleteResult> =>
  createBulkDeleteRecurringTransactionsAction(await createServerPorts())(input);
