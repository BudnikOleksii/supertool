import type { DishesApi } from '@supertool/core/src/ports/backend-api';

import type { ResponseReader } from './create-response-reader';
import type { Client } from './generated/client';

import { DishesApiService } from './generated/sdk.gen';

export const createDishesApi = (client: Client, reader: ResponseReader): DishesApi => ({
  findAll: (query) => reader.readContent(DishesApiService.dishesFindAll({ client, query })),
  create: (body) => reader.readContent(DishesApiService.dishesCreate({ client, body })),
  update: (id, body) =>
    reader.readContent(DishesApiService.dishesUpdate({ client, path: { id }, body })),
  remove: (id) => reader.readNothing(DishesApiService.dishesRemove({ client, path: { id } })),
});
