import type { AuthGateway } from '@supertool/core/src/ports/auth-gateway';
import type { ErrorReporter } from '@supertool/core/src/ports/error-reporter';
import type { ClientPorts } from '@supertool/core/src/ports/registry';

import { createFakeAuthGateway } from './create-fake-auth-gateway';

export interface FakeClientPortsOverrides {
  auth?: Partial<AuthGateway>;
  errorReporter?: ErrorReporter;
}

export const createFakeClientPorts = ({
  auth,
  errorReporter = { report: () => undefined },
}: FakeClientPortsOverrides = {}): ClientPorts => ({
  auth: createFakeAuthGateway(auth),
  errorReporter,
});
