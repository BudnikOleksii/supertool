import 'server-only';
import { createEnvConfig } from '@supertool/adapter-env/src/create-env-config';
import type { ServerPorts } from '@supertool/core/src/ports/registry';

import { createErrorReporter } from './create-error-reporter';

export const createServerPorts = (): ServerPorts => ({
  env: createEnvConfig(),
  errorReporter: createErrorReporter(),
});
