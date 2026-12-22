import type { AuthGateway } from '@supertool/core/src/ports/auth-gateway';
import type { ClientPorts } from '@supertool/core/src/ports/registry';

import { createFakeAuthGateway } from './create-fake-auth-gateway';

export interface FakeClientPortsOverrides {
  auth?: Partial<AuthGateway>;
}

export const createFakeClientPorts = ({ auth }: FakeClientPortsOverrides = {}): ClientPorts => ({
  auth: createFakeAuthGateway(auth),
});
