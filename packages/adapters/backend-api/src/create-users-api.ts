import type { UsersApi } from '@supertool/core/src/ports/backend-api';

import type { ResponseReader } from './create-response-reader';
import type { Client } from './generated/client';

import { UsersApiService } from './generated/sdk.gen';

export const createUsersApi = (client: Client, reader: ResponseReader): UsersApi => ({
  me: () => reader.readContent(UsersApiService.usersMe({ client })),
  updateMe: (body) => reader.readContent(UsersApiService.usersUpdateMe({ client, body })),
  deleteMe: () => reader.readNothing(UsersApiService.usersDeleteMe({ client })),
});
