import 'server-only';
import { cookies } from 'next/headers';

import { createServerSession } from '@supertool/adapter-auth/src/create-server-session';
import { createBackendApi } from '@supertool/adapter-backend-api/src/create-backend-api';
import { createEnvConfig } from '@supertool/adapter-env/src/create-env-config';
import type { ServerPorts } from '@supertool/core/src/ports/registry';

import { createErrorReporter } from './create-error-reporter';

export const createServerPorts = async (): Promise<ServerPorts> => {
  const cookieStore = await cookies();
  const env = createEnvConfig();
  const errorReporter = createErrorReporter();

  return {
    backendApi: createBackendApi({
      apiUrl: env.apiUrl,
      cookieHeader: cookieStore.toString(),
      errorReporter,
    }),
    env,
    errorReporter,
    session: createServerSession({ cookieStore }),
  };
};
