import { afterEach, describe, expect, it, vi } from 'vitest';

import { createServerPorts } from './create-server-ports';

describe('createServerPorts', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('builds the env port from the environment', () => {
    vi.stubEnv('API_URL', 'http://api.internal:4000');

    expect(createServerPorts()).toEqual({ env: { apiUrl: 'http://api.internal:4000' } });
  });

  it('builds a new container on every call', () => {
    vi.stubEnv('API_URL', 'http://api.internal:4000');

    expect(createServerPorts()).not.toBe(createServerPorts());
  });

  it('lets the error of a broken environment through', () => {
    vi.stubEnv('API_URL', undefined);

    expect(() => createServerPorts()).toThrow('API_URL');
  });
});
