import { createClient } from '@hey-api/client-fetch';

import { UsersApiService } from './generated/sdk.gen';

export const createBackendApi = () => ({ client: createClient(), users: UsersApiService });
