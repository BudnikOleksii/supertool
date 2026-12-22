import { cache } from 'react';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import type { UserResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError } from '@supertool/core/src/app-error/app-error';

export const fetchProfile = cache(async (): Promise<UserResponseDto | null> => {
  try {
    const { backendApi } = await getServerPorts();

    return await backendApi.users.me();
  } catch (error) {
    if (error instanceof AppError) {
      return null;
    }

    throw error;
  }
});
