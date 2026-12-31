import { afterEach, describe, expect, it, vi } from 'vitest';

import { createEnvConfig } from './create-env-config';

const API_URL = 'http://api.internal:4000';

describe('createEnvConfig', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns the API origin', () => {
    vi.stubEnv('API_URL', API_URL);

    expect(createEnvConfig()).toMatchObject({ apiUrl: API_URL });
  });

  it('trims the value', () => {
    vi.stubEnv('API_URL', `  ${API_URL}\n`);

    expect(createEnvConfig()).toMatchObject({ apiUrl: API_URL });
  });

  it('reads the environment on every call', () => {
    vi.stubEnv('API_URL', undefined);
    expect(() => createEnvConfig()).toThrow('API_URL');

    vi.stubEnv('API_URL', API_URL);
    expect(createEnvConfig()).toMatchObject({ apiUrl: API_URL });
  });

  it.each([undefined, '', '   ', 'not a url', 'localhost:3001', '/api', 'ftp://api.internal'])(
    'throws an error that names API_URL when it is %j',
    (value) => {
      vi.stubEnv('API_URL', value);

      expect(() => createEnvConfig()).toThrow('API_URL must be set to an absolute http(s) URL');
    },
  );

  it.each([undefined, '', '  '])('uses the local addresses of the tools for %j', (value) => {
    vi.stubEnv('API_URL', API_URL);
    vi.stubEnv('MONEY_TRACKER_URL', value);
    vi.stubEnv('HEALTH_AND_FOOD_URL', value);

    expect(createEnvConfig()).toEqual({
      apiUrl: API_URL,
      moneyTrackerUrl: 'http://localhost:3000',
      healthAndFoodUrl: 'http://localhost:3002',
    });
  });

  it('reads the addresses of the tools without a slash at the end', () => {
    vi.stubEnv('API_URL', API_URL);
    vi.stubEnv('MONEY_TRACKER_URL', 'https://money.test/');
    vi.stubEnv('HEALTH_AND_FOOD_URL', ' https://food.test ');

    expect(createEnvConfig()).toMatchObject({
      moneyTrackerUrl: 'https://money.test',
      healthAndFoodUrl: 'https://food.test',
    });
  });

  it.each(['MONEY_TRACKER_URL', 'HEALTH_AND_FOOD_URL'])('names %s when it is broken', (name) => {
    vi.stubEnv('API_URL', API_URL);
    vi.stubEnv(name, 'localhost:3002');

    expect(() => createEnvConfig()).toThrow(`${name} must be set to an absolute http(s) URL`);
  });
});
