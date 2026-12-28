import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';

import type { ResponseReader } from './create-response-reader';
import type { Client } from './generated/client';

import { RecurringTransactionsApiService } from './generated/sdk.gen';

export const createRecurringTransactionsApi = (
  client: Client,
  reader: ResponseReader,
): RecurringTransactionsApi => ({
  findAll: (query) =>
    reader.readContent(
      RecurringTransactionsApiService.recurringTransactionsFindAll({ client, query }),
    ),
  findOne: (id) =>
    reader.readContent(
      RecurringTransactionsApiService.recurringTransactionsFindOne({ client, path: { id } }),
    ),
  create: (body) =>
    reader.readContent(
      RecurringTransactionsApiService.recurringTransactionsCreate({ client, body }),
    ),
  update: (id, body) =>
    reader.readContent(
      RecurringTransactionsApiService.recurringTransactionsUpdate({ client, path: { id }, body }),
    ),
});
