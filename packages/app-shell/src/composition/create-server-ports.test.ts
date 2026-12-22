import { afterEach, describe, expect, it, vi } from 'vitest';

import { createServerPorts } from './create-server-ports';

vi.mock('server-only', () => ({}));

describe('createServerPorts', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('builds the env port from the environment', () => {
    vi.stubEnv('API_URL', 'http://api.internal:4000');

    expect(createServerPorts().env).toEqual({ apiUrl: 'http://api.internal:4000' });
  });

  it('builds an error reporter that writes to the console', () => {
    vi.stubEnv('API_URL', 'http://api.internal:4000');
    const consoleError = vi.spyOn(globalThis.console, 'error').mockReturnValue(undefined);
    const error = new Error('request failed');

    createServerPorts().errorReporter.report(error);

    expect(consoleError.mock.calls).toEqual([[error]]);
    consoleError.mockRestore();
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
