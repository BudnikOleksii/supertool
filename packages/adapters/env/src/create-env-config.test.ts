import { afterEach, describe, expect, it, vi } from 'vitest';

import { createEnvConfig } from './create-env-config';

const API_URL = 'http://api.internal:4000';

describe('createEnvConfig', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns the API origin', () => {
    vi.stubEnv('API_URL', API_URL);

    expect(createEnvConfig()).toEqual({ apiUrl: API_URL });
  });

  it('trims the value', () => {
    vi.stubEnv('API_URL', `  ${API_URL}\n`);

    expect(createEnvConfig()).toEqual({ apiUrl: API_URL });
  });

  it('reads the environment on every call', () => {
    vi.stubEnv('API_URL', undefined);
    expect(() => createEnvConfig()).toThrow('API_URL');

    vi.stubEnv('API_URL', API_URL);
    expect(createEnvConfig()).toEqual({ apiUrl: API_URL });
  });

  it.each([undefined, '', '   ', 'not a url', 'localhost:3001', '/api', 'ftp://api.internal'])(
    'throws an error that names API_URL when it is %j',
    (value) => {
      vi.stubEnv('API_URL', value);

      expect(() => createEnvConfig()).toThrow('API_URL must be set to an absolute http(s) URL');
    },
  );
});
