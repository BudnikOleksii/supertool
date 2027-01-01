import type { RecipesApi } from '@supertool/core/src/ports/backend-api';

import type { ResponseReader } from './create-response-reader';
import type { Client } from './generated/client';

import { RecipesApiService } from './generated/sdk.gen';

export const createRecipesApi = (client: Client, reader: ResponseReader): RecipesApi => ({
  findAll: (query) => reader.readContent(RecipesApiService.recipesFindAll({ client, query })),
  findOne: (id) => reader.readContent(RecipesApiService.recipesFindOne({ client, path: { id } })),
  create: (body) => reader.readContent(RecipesApiService.recipesCreate({ client, body })),
  update: (id, body) =>
    reader.readContent(RecipesApiService.recipesUpdate({ client, path: { id }, body })),
  remove: (id) => reader.readNothing(RecipesApiService.recipesRemove({ client, path: { id } })),
});
