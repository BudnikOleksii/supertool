import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';

import type { ResponseReader } from './create-response-reader';
import type { Client } from './generated/client';

import { TransactionsApiService } from './generated/sdk.gen';

export const createTransactionsApi = (client: Client, reader: ResponseReader): TransactionsApi => ({
  findAll: (query) =>
    reader.readContent(TransactionsApiService.transactionsFindAll({ client, query })),
  findOne: (id) =>
    reader.readContent(TransactionsApiService.transactionsFindOne({ client, path: { id } })),
  create: (body) => reader.readContent(TransactionsApiService.transactionsCreate({ client, body })),
  update: (id, body) =>
    reader.readContent(TransactionsApiService.transactionsUpdate({ client, path: { id }, body })),
  remove: (id) =>
    reader.readNothing(TransactionsApiService.transactionsRemove({ client, path: { id } })),
  bulkDelete: (body) =>
    reader.readContent(TransactionsApiService.transactionsBulkDelete({ client, body })),
  importPreview: (file) =>
    reader.readContent(
      TransactionsApiService.transactionsImportPreview({ client, body: { file } }),
    ),
  importExecute: (file, previewToken) =>
    reader.readContent(
      TransactionsApiService.transactionsImport({ client, body: { file, previewToken } }),
    ),
  export: (query) =>
    reader.readFile(TransactionsApiService.transactionsExport({ client, query, parseAs: 'blob' })),
});
