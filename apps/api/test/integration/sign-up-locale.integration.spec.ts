import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { buildTestUser, createAuthClient, extractSessionCookie } from '../helpers/auth-client.js';
import { createHttpClient } from '../helpers/http-client.js';
import {
  bootIntegrationApp,
  configureTestEnvironment,
  stopIntegrationApp,
} from '../helpers/integration-app.js';
import {
  BOOT_TIMEOUT_MS,
  buildDatabaseUrl,
  runMigrations,
  startPostgresContainer,
} from '../helpers/postgres-container.js';

const SIGN_UP_PATH = '/api/v1/auth/sign-up/email';
const UPDATE_USER_PATH = '/api/v1/auth/update-user';
const DEFAULT_PROFILE = {
  locale: 'en',
  role: 'user',
  defaultCurrency: null,
  onboardingCompleted: false,
};

const OVERLONG_LOCALE_LENGTH = 10_000;
const OVERLONG_LOCALE = 'u'.repeat(OVERLONG_LOCALE_LENGTH);

const UNSUPPORTED_LOCALE_LIST = [
  ['an unknown language', 'de'],
  ['another case', 'UK'],
  ['a text that is far too long', OVERLONG_LOCALE],
  ['an empty text', ''],
  ['null', null],
  ['a number', 1],
  ['a list', ['uk']],
] as const;

let container: StartedTestContainer | undefined = undefined;
let app: INestApplication | undefined = undefined;
let baseUrl = '';

const { readJson, getJson, postJson } = createHttpClient(() => baseUrl);
const { signUp } = createAuthClient({ postJson });

const fetchProfile = async (cookie: string): Promise<Record<string, unknown>> =>
  readJson<Record<string, unknown>>(await getJson('/api/v1/users/me', cookie));

const signUpWith = async (suffix: string, extraFields: object): Promise<Response> =>
  postJson(SIGN_UP_PATH, { ...buildTestUser(suffix), ...extraFields });

beforeAll(async () => {
  container = await startPostgresContainer();
  const databaseUrl = buildDatabaseUrl(container);
  configureTestEnvironment(databaseUrl);
  await runMigrations(databaseUrl);
  ({ app, baseUrl } = await bootIntegrationApp());
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  await stopIntegrationApp({ app, container });
});

describe('the locale of a sign-up', () => {
  it('is saved to the new profile', async () => {
    const response = await signUpWith('locale-uk', { locale: 'uk' });

    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
    await expect(fetchProfile(extractSessionCookie(response))).resolves.toMatchObject({
      ...DEFAULT_PROFILE,
      locale: 'uk',
    });
  });

  it('is the default one when the request has none', async () => {
    const response = await signUp(buildTestUser('locale-missing'));
    const { user } = await readJson<{ user: object }>(response);

    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(user).not.toHaveProperty('locale');
    await expect(fetchProfile(extractSessionCookie(response))).resolves.toMatchObject(
      DEFAULT_PROFILE,
    );
  });

  it.each(UNSUPPORTED_LOCALE_LIST)('is the default one for %s', async (name, locale) => {
    const response = await signUpWith(`locale-${name.replaceAll(' ', '-')}`, { locale });

    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
    await expect(fetchProfile(extractSessionCookie(response))).resolves.toMatchObject(
      DEFAULT_PROFILE,
    );
  });

  it('opens no way to other fields of the profile', async () => {
    const response = await signUpWith('locale-other-fields', {
      locale: 'uk',
      defaultCurrency: 'USD',
      onboardingCompleted: true,
      emailVerified: true,
      role: 'admin',
    });
    const cookie = extractSessionCookie(response);
    const session = await readJson<{ user: object }>(
      await getJson('/api/v1/auth/get-session', cookie),
    );

    await expect(fetchProfile(cookie)).resolves.toMatchObject({ ...DEFAULT_PROFILE, locale: 'uk' });
    expect(session.user).toMatchObject({ emailVerified: false });
    expect(session.user).not.toHaveProperty('locale');
  });
});

describe('the locale of a stored profile', () => {
  it('survives an update through better-auth with an unsupported locale', async () => {
    const cookie = extractSessionCookie(await signUpWith('locale-update', { locale: 'uk' }));

    await postJson(UPDATE_USER_PATH, { name: 'Renamed', locale: 'de' }, cookie);

    await expect(fetchProfile(cookie)).resolves.toMatchObject({ name: 'Renamed', locale: 'uk' });
  });
});
