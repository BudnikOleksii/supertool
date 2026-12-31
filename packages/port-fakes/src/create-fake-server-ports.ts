import type { ServerPorts } from '@supertool/core/src/ports/registry';

import type { FakeBackendApiOverrides } from './create-fake-backend-api';

import { createFakeBackendApi } from './create-fake-backend-api';

const FAKE_API_URL = 'http://api.fake';

export interface FakeServerPortsOverrides extends Partial<Omit<ServerPorts, 'backendApi'>> {
  backendApi?: FakeBackendApiOverrides;
}

export const createFakeServerPorts = ({
  backendApi,
  ...overrides
}: FakeServerPortsOverrides = {}): ServerPorts => ({
  backendApi: createFakeBackendApi(backendApi),
  env: {
    apiUrl: FAKE_API_URL,
    moneyTrackerUrl: 'http://money-tracker.test',
    healthAndFoodUrl: 'http://health-and-food.test',
  },
  errorReporter: { report: () => undefined },
  session: { clearSessionCookies: async () => undefined },
  ...overrides,
});
