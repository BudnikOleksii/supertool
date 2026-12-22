import { createAuthGateway } from '@supertool/adapter-auth/src/create-auth-gateway';
import type { ClientPorts } from '@supertool/core/src/ports/registry';

import { createErrorReporter } from './create-error-reporter';

export const createClientPorts = (): ClientPorts => ({
  auth: createAuthGateway({ errorReporter: createErrorReporter() }),
});
