import { describe, expect, it } from 'vitest';

import { envSchema, parseEnv } from './env.schema';

const DEFAULT_PORT = 3001;
const EXPLICIT_PORT = 8080;

const VALID_ENV = {
  DATABASE_URL: 'postgres://user:pass@db:5432/supertool',
  BETTER_AUTH_SECRET: 'a-strong-secret',
  BETTER_AUTH_URL: 'http://localhost:3001',
  AUTH_TRUSTED_ORIGINS: 'http://localhost:3000',
  SEED_OPERATOR_PASSWORD: 'operator-password',
};

const NODE_ENV_LIST = envSchema.shape.NODE_ENV.unwrap().options;
const NON_PRODUCTION_NODE_ENV_LIST = NODE_ENV_LIST.filter((nodeEnv) => nodeEnv !== 'production');

describe('parseEnv', () => {
  it('parses a complete environment and applies the non-secret defaults', () => {
    const env = parseEnv(VALID_ENV);

    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(DEFAULT_PORT);
    expect(env.AUTH_RATE_LIMIT_DISABLED).toBe('false');
    expect(env.DATABASE_URL).toBe(VALID_ENV.DATABASE_URL);
    expect(env.SEED_OPERATOR_EMAIL).toBe('operator@supertool.local');
    expect(env.SEED_OPERATOR_NAME).toBe('Operator');
  });

  it('throws when SEED_OPERATOR_PASSWORD is missing — no fallback', () => {
    expect(() =>
      parseEnv({
        DATABASE_URL: VALID_ENV.DATABASE_URL,
        BETTER_AUTH_SECRET: 's',
        BETTER_AUTH_URL: 'http://localhost:3001',
        AUTH_TRUSTED_ORIGINS: 'http://localhost:3000',
      }),
    ).toThrowError(/SEED_OPERATOR_PASSWORD/);
  });

  it('rejects a SEED_OPERATOR_PASSWORD shorter than the better-auth minimum', () => {
    expect(() => parseEnv({ ...VALID_ENV, SEED_OPERATOR_PASSWORD: 'short' })).toThrowError(
      /SEED_OPERATOR_PASSWORD/,
    );
  });

  it('accepts explicit valid values and coerces PORT to a number', () => {
    const env = parseEnv({ ...VALID_ENV, NODE_ENV: 'production', PORT: String(EXPLICIT_PORT) });

    expect(env.NODE_ENV).toBe('production');
    expect(env.PORT).toBe(EXPLICIT_PORT);
  });

  it('throws when DATABASE_URL is missing — no fallback', () => {
    expect(() =>
      parseEnv({
        BETTER_AUTH_SECRET: 's',
        BETTER_AUTH_URL: 'http://localhost:3001',
        AUTH_TRUSTED_ORIGINS: 'http://localhost:3000',
      }),
    ).toThrowError(/DATABASE_URL/);
  });

  it('throws when BETTER_AUTH_SECRET is missing — no fallback', () => {
    expect(() =>
      parseEnv({
        DATABASE_URL: VALID_ENV.DATABASE_URL,
        BETTER_AUTH_URL: 'http://localhost:3001',
        AUTH_TRUSTED_ORIGINS: 'http://localhost:3000',
      }),
    ).toThrowError(/BETTER_AUTH_SECRET/);
  });

  it('rejects a malformed DATABASE_URL', () => {
    expect(() => parseEnv({ ...VALID_ENV, DATABASE_URL: 'not-a-url' })).toThrowError(
      /DATABASE_URL/,
    );
  });

  it('fails fast with a readable message naming an invalid PORT', () => {
    expect(() => parseEnv({ ...VALID_ENV, PORT: 'not-a-port' })).toThrowError(/PORT/);
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(() => parseEnv({ ...VALID_ENV, NODE_ENV: 'staging' })).toThrowError(/NODE_ENV/);
  });
});

describe('parseEnv with AUTH_RATE_LIMIT_DISABLED', () => {
  it('refuses a disabled auth rate limit in production and says why', () => {
    expect(() =>
      parseEnv({ ...VALID_ENV, NODE_ENV: 'production', AUTH_RATE_LIMIT_DISABLED: 'true' }),
    ).toThrowError(
      /AUTH_RATE_LIMIT_DISABLED: .*rate limit protects sign-in, sign-up and change-password in production/,
    );
  });

  it.each(NON_PRODUCTION_NODE_ENV_LIST)(
    'accepts a disabled auth rate limit with NODE_ENV=%s',
    (nodeEnv) => {
      const env = parseEnv({ ...VALID_ENV, NODE_ENV: nodeEnv, AUTH_RATE_LIMIT_DISABLED: 'true' });

      expect(env.AUTH_RATE_LIMIT_DISABLED).toBe('true');
    },
  );

  it.each(NODE_ENV_LIST)('keeps the auth rate limit on with NODE_ENV=%s', (nodeEnv) => {
    const unsetEnv = parseEnv({ ...VALID_ENV, NODE_ENV: nodeEnv });
    const explicitEnv = parseEnv({
      ...VALID_ENV,
      NODE_ENV: nodeEnv,
      AUTH_RATE_LIMIT_DISABLED: 'false',
    });

    expect(unsetEnv.AUTH_RATE_LIMIT_DISABLED).toBe('false');
    expect(explicitEnv.AUTH_RATE_LIMIT_DISABLED).toBe('false');
  });
});

describe('parseEnv with APP_TIME_ZONE', () => {
  it('uses Europe/Kyiv without a value', () => {
    expect(parseEnv(VALID_ENV).APP_TIME_ZONE).toBe('Europe/Kyiv');
  });

  it.each(['America/New_York', 'UTC'])('keeps the time zone %s as given', (timeZone) => {
    expect(parseEnv({ ...VALID_ENV, APP_TIME_ZONE: timeZone }).APP_TIME_ZONE).toBe(timeZone);
  });

  it.each(['Mars/Base', ''])(
    'refuses the unknown time zone "%s" and names the variable',
    (value) => {
      expect(() => parseEnv({ ...VALID_ENV, APP_TIME_ZONE: value })).toThrowError(/APP_TIME_ZONE/);
    },
  );
});
