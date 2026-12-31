import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ServerPorts } from '@supertool/core/src/ports/registry';

import { getServerPorts } from './get-server-ports';

vi.mock('server-only', () => ({}));

vi.mock('next/headers', () => ({
  cookies: () => Promise.resolve({ getAll: () => [], delete: vi.fn() }),
}));

vi.mock('react', () => ({
  cache: (create: () => Promise<ServerPorts>) => {
    const containerMap = new Map<typeof create, Promise<ServerPorts>>();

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

  it('returns one container of createServerPorts, memoized with React cache', async () => {
    vi.stubEnv('API_URL', 'http://api.internal:4000');

    const ports = await getServerPorts();

    expect(ports.env).toMatchObject({ apiUrl: 'http://api.internal:4000' });
    expect(await getServerPorts()).toBe(ports);
  });
});
