import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ServerPorts } from '@supertool/core/src/ports/registry';

import { getServerPorts } from './get-server-ports';

vi.mock('server-only', () => ({}));

vi.mock('react', () => ({
  cache: (create: () => ServerPorts) => {
    const containerMap = new Map<typeof create, ServerPorts>();

    return () => {
      const container = containerMap.get(create) ?? create();
      containerMap.set(create, container);

      return container;
    };
  },
}));

describe('getServerPorts', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns one container of createServerPorts, memoized with React cache', () => {
    vi.stubEnv('API_URL', 'http://api.internal:4000');

    const ports = getServerPorts();

    expect(ports.env).toEqual({ apiUrl: 'http://api.internal:4000' });
    expect(getServerPorts()).toBe(ports);
  });
});
