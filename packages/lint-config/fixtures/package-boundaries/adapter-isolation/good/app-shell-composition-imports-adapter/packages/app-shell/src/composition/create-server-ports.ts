import { createBackendApi } from '@supertool/adapter-backend-api/src/create-backend-api';
import { createEnvConfig } from '@supertool/adapter-env/src/create-env-config';

export const createServerPorts = () => ({ backendApi: createBackendApi(createEnvConfig()) });
