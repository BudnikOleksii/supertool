import type { CategoriesApi } from '@supertool/core/src/ports/backend-api';

import type { ResponseReader } from './create-response-reader';
import type { Client } from './generated/client';

import { TransactionCategoriesApiService } from './generated/sdk.gen';

export const createCategoriesApi = (client: Client, reader: ResponseReader): CategoriesApi => ({
  findAll: () =>
    reader.readContent(TransactionCategoriesApiService.transactionCategoriesFindAll({ client })),
  create: (body) =>
    reader.readContent(
      TransactionCategoriesApiService.transactionCategoriesCreate({ client, body }),
    ),
  createDefaults: () =>
    reader.readContent(
      TransactionCategoriesApiService.transactionCategoriesCreateDefaults({ client }),
    ),
  update: (id, body) =>
    reader.readContent(
      TransactionCategoriesApiService.transactionCategoriesUpdate({ client, path: { id }, body }),
    ),
  remove: (id, body) =>
    reader.readNothing(
      TransactionCategoriesApiService.transactionCategoriesRemove({ client, path: { id }, body }),
    ),
});
