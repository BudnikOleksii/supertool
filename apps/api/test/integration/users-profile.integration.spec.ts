import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { buildTestUser, createAuthClient } from '../helpers/auth-client.js';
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

interface UserBody {
  id: string;
  email: string;
  name: string;
  firstName: string | null;
  lastName: string | null;
  role: string;
  locale: string;
  defaultCurrency: string | null;
  onboardingCompleted: boolean;
}

interface ErrorBody {
  code: string;
}

const STORED_PREFERENCES = { locale: 'uk', defaultCurrency: 'UAH', onboardingCompleted: true };

let container: StartedTestContainer | undefined = undefined;
let pool: Pool | undefined = undefined;
let app: INestApplication | undefined = undefined;
let baseUrl = '';

const httpClient = createHttpClient(() => baseUrl);
const { readJson, getJson, patchJson } = httpClient;
const { registerAndSignIn } = createAuthClient(httpClient);

const getPool = (): Pool => {
  if (!pool) {
    throw new Error('Postgres pool is not initialised');
  }
  return pool;
};

const readProfile = async (cookie: string): Promise<UserBody> =>
  readJson<UserBody>(await getJson('/api/v1/users/me', cookie));

beforeAll(async () => {
  container = await startPostgresContainer();
  const databaseUrl = buildDatabaseUrl(container);
  configureTestEnvironment(databaseUrl);
  await runMigrations(databaseUrl);
  pool = new Pool({ connectionString: databaseUrl });
  ({ app, baseUrl } = await bootIntegrationApp());
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  await stopIntegrationApp({ app, container, poolList: [pool] });
});

describe('users profile update (Testcontainers Postgres)', () => {
  it('persists first and last name and recomposes the display name on a subsequent read', async () => {
    const cookie = await registerAndSignIn(buildTestUser('persist'));

    const patchResponse = await patchJson(
      '/api/v1/users/me',
      { firstName: 'Ann', lastName: 'Smith', locale: 'uk', defaultCurrency: 'UAH' },
      cookie,
    );
    const patchBody = await readJson<UserBody>(patchResponse);
    const expectedProfile = {
      firstName: 'Ann',
      lastName: 'Smith',
      name: 'Ann Smith',
      locale: 'uk',
      defaultCurrency: 'UAH',
    };

    expect(patchResponse.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(patchBody).toMatchObject(expectedProfile);
    expect(await readProfile(cookie)).toMatchObject(expectedProfile);
  });

  it('recomposes the display name from a partial PATCH that only changes the first name', async () => {
    const cookie = await registerAndSignIn(buildTestUser('partial-patch'));

    await patchJson('/api/v1/users/me', { firstName: 'Ann', lastName: 'Smith' }, cookie);
    const patchResponse = await patchJson('/api/v1/users/me', { firstName: 'Anna' }, cookie);
    const patchBody = await readJson<UserBody>(patchResponse);

    expect(patchBody).toMatchObject({ firstName: 'Anna', lastName: 'Smith', name: 'Anna Smith' });
    expect(await readProfile(cookie)).toMatchObject({
      firstName: 'Anna',
      lastName: 'Smith',
      name: 'Anna Smith',
    });
  });

  it('persists first and last name captured at sign-up and composes the display name', async () => {
    const cookie = await registerAndSignIn(buildTestUser('signup-names'));

    expect(await readProfile(cookie)).toMatchObject({
      firstName: 'User',
      lastName: 'signup-names',
      name: 'User signup-names',
    });
  });

  it('scopes the update to the session user and never touches another user', async () => {
    const userA = buildTestUser('scope-a');
    const userB = buildTestUser('scope-b');
    const cookieA = await registerAndSignIn(userA);
    const cookieB = await registerAndSignIn(userB);

    await patchJson('/api/v1/users/me', { firstName: 'Alice', lastName: 'Anderson' }, cookieA);
    await patchJson('/api/v1/users/me', { firstName: 'Bob', lastName: 'Brown' }, cookieB);

    const [bodyA, bodyB] = await Promise.all([readProfile(cookieA), readProfile(cookieB)]);

    expect(bodyA).toMatchObject({ email: userA.email, name: 'Alice Anderson' });
    expect(bodyB).toMatchObject({ email: userB.email, name: 'Bob Brown' });
    expect(bodyA.id).not.toBe(bodyB.id);
  });

  it('starts a fresh user with onboardingCompleted false', async () => {
    const cookie = await registerAndSignIn(buildTestUser('onboarding-fresh'));

    expect(await readProfile(cookie)).toMatchObject({ onboardingCompleted: false });
  });

  it('persists onboardingCompleted true via update and round-trips it on read', async () => {
    const cookie = await registerAndSignIn(buildTestUser('onboarding-complete'));

    const patchResponse = await patchJson(
      '/api/v1/users/me',
      { onboardingCompleted: true },
      cookie,
    );
    const patchBody = await readJson<UserBody>(patchResponse);

    expect(patchResponse.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(patchBody.onboardingCompleted).toBe(true);
    expect(await readProfile(cookie)).toMatchObject({ onboardingCompleted: true });
  });

  it('rejects an out-of-list currency with a 400 VALIDATION_ERROR envelope', async () => {
    const cookie = await registerAndSignIn(buildTestUser('invalid-currency'));

    const response = await patchJson('/api/v1/users/me', { defaultCurrency: 'XXX' }, cookie);
    const body = await readJson<ErrorBody>(response);

    expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
    expect(body.code).toBe(ErrorCode.ValidationError);
  });
});

describe('users profile name normalisation (Testcontainers Postgres)', () => {
  it('trims padded names before storing them and composes a clean display name', async () => {
    const cookie = await registerAndSignIn(buildTestUser('trim-padded'));

    const patchResponse = await patchJson(
      '/api/v1/users/me',
      { firstName: '  Ann ', lastName: ' Smith  ' },
      cookie,
    );
    const patchBody = await readJson<UserBody>(patchResponse);
    const expectedProfile = { firstName: 'Ann', lastName: 'Smith', name: 'Ann Smith' };

    expect(patchResponse.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(patchBody).toMatchObject(expectedProfile);
    expect(await readProfile(cookie)).toMatchObject(expectedProfile);
  });

  it('stores a whitespace-only last name as null and leaves no trailing space in the display name', async () => {
    const cookie = await registerAndSignIn(buildTestUser('clear-last-name'));

    await patchJson('/api/v1/users/me', { firstName: 'Ann', lastName: 'Smith' }, cookie);
    const patchResponse = await patchJson('/api/v1/users/me', { lastName: '  ' }, cookie);
    const patchBody = await readJson<UserBody>(patchResponse);
    const actualProfile = await readProfile(cookie);

    expect(patchResponse.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(patchBody.lastName).toBeNull();
    expect(patchBody.name).toBe('Ann');
    expect(actualProfile.lastName).toBeNull();
    expect(actualProfile).toMatchObject({ firstName: 'Ann', name: 'Ann' });
  });

  it('rejects a whitespace-only first name with a 400 VALIDATION_ERROR and keeps the stored name', async () => {
    const cookie = await registerAndSignIn(buildTestUser('blank-first-name'));

    await patchJson('/api/v1/users/me', { firstName: 'Ann', lastName: 'Smith' }, cookie);
    const response = await patchJson('/api/v1/users/me', { firstName: '   ' }, cookie);
    const body = await readJson<ErrorBody>(response);

    expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
    expect(body.code).toBe(ErrorCode.ValidationError);
    expect(await readProfile(cookie)).toMatchObject({ firstName: 'Ann', name: 'Ann Smith' });
  });

  it('rejects a null first name with a 400 VALIDATION_ERROR and keeps the stored profile', async () => {
    const cookie = await registerAndSignIn(buildTestUser('null-first-name'));

    await patchJson('/api/v1/users/me', { firstName: 'Ann', lastName: 'Smith' }, cookie);
    const response = await patchJson('/api/v1/users/me', { firstName: null }, cookie);
    const body = await readJson<ErrorBody>(response);

    expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
    expect(body.code).toBe(ErrorCode.ValidationError);
    expect(await readProfile(cookie)).toMatchObject({
      firstName: 'Ann',
      lastName: 'Smith',
      name: 'Ann Smith',
    });
  });

  it('clears the last name when it is sent as null', async () => {
    const cookie = await registerAndSignIn(buildTestUser('null-last-name'));

    await patchJson('/api/v1/users/me', { firstName: 'Ann', lastName: 'Smith' }, cookie);
    const patchResponse = await patchJson('/api/v1/users/me', { lastName: null }, cookie);
    const patchBody = await readJson<UserBody>(patchResponse);
    const actualProfile = await readProfile(cookie);

    expect(patchResponse.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(patchBody.lastName).toBeNull();
    expect(patchBody.name).toBe('Ann');
    expect(actualProfile.lastName).toBeNull();
    expect(actualProfile).toMatchObject({ firstName: 'Ann', name: 'Ann' });
  });

  it('trims a padded first name sent alone and keeps the stored last name', async () => {
    const cookie = await registerAndSignIn(buildTestUser('trim-partial'));

    await patchJson('/api/v1/users/me', { firstName: 'Ann', lastName: 'Smith' }, cookie);
    const patchResponse = await patchJson('/api/v1/users/me', { firstName: '  Anna ' }, cookie);
    const patchBody = await readJson<UserBody>(patchResponse);
    const expectedProfile = { firstName: 'Anna', lastName: 'Smith', name: 'Anna Smith' };

    expect(patchResponse.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(patchBody).toMatchObject(expectedProfile);
    expect(await readProfile(cookie)).toMatchObject(expectedProfile);
  });

  it('keeps whitespace inside the stored parts and turns it into one space in the display name', async () => {
    const cookie = await registerAndSignIn(buildTestUser('inner-spaces'));

    const patchResponse = await patchJson(
      '/api/v1/users/me',
      { firstName: 'Ann  Marie', lastName: 'van   Dyke' },
      cookie,
    );
    const patchBody = await readJson<UserBody>(patchResponse);
    const expectedProfile = {
      firstName: 'Ann  Marie',
      lastName: 'van   Dyke',
      name: 'Ann Marie van Dyke',
    };

    expect(patchResponse.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(patchBody).toMatchObject(expectedProfile);
    expect(await readProfile(cookie)).toMatchObject(expectedProfile);
  });

  it('composes a clean display name over a stored last name with whitespace around it', async () => {
    const user = buildTestUser('stored-padded-last-name');
    const cookie = await registerAndSignIn(user);

    await getPool().query('UPDATE users SET last_name = $1 WHERE email = $2', [
      ' Smith',
      user.email,
    ]);

    expect(await readProfile(cookie)).toMatchObject({ lastName: ' Smith' });

    const patchResponse = await patchJson('/api/v1/users/me', { firstName: 'Anna' }, cookie);
    const patchBody = await readJson<UserBody>(patchResponse);
    const expectedProfile = { firstName: 'Anna', lastName: ' Smith', name: 'Anna Smith' };

    expect(patchResponse.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(patchBody).toMatchObject(expectedProfile);
    expect(await readProfile(cookie)).toMatchObject(expectedProfile);
  });

  it('leaves the stored names unchanged when a PATCH carries no name field', async () => {
    const cookie = await registerAndSignIn(buildTestUser('no-name-field'));

    await patchJson('/api/v1/users/me', { firstName: 'Ann', lastName: 'Smith' }, cookie);
    const patchResponse = await patchJson('/api/v1/users/me', { locale: 'uk' }, cookie);
    const patchBody = await readJson<UserBody>(patchResponse);
    const expectedProfile = {
      firstName: 'Ann',
      lastName: 'Smith',
      name: 'Ann Smith',
      locale: 'uk',
    };

    expect(patchResponse.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(patchBody).toMatchObject(expectedProfile);
    expect(await readProfile(cookie)).toMatchObject(expectedProfile);
  });
});

describe('users profile preferences (Testcontainers Postgres)', () => {
  it.each(['locale', 'onboardingCompleted', 'defaultCurrency'])(
    'rejects a null %s with a 400 VALIDATION_ERROR and keeps the stored profile',
    async (propertyName) => {
      const cookie = await registerAndSignIn(buildTestUser(`null-${propertyName.toLowerCase()}`));

      await patchJson('/api/v1/users/me', STORED_PREFERENCES, cookie);
      const response = await patchJson('/api/v1/users/me', { [propertyName]: null }, cookie);
      const body = await readJson<ErrorBody>(response);

      expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
      expect(body.code).toBe(ErrorCode.ValidationError);
      expect(await readProfile(cookie)).toMatchObject(STORED_PREFERENCES);
    },
  );

  it('leaves the stored preferences unchanged when a PATCH carries only a first name', async () => {
    const cookie = await registerAndSignIn(buildTestUser('no-preference-field'));

    await patchJson('/api/v1/users/me', STORED_PREFERENCES, cookie);
    const patchResponse = await patchJson('/api/v1/users/me', { firstName: 'Anna' }, cookie);
    const patchBody = await readJson<UserBody>(patchResponse);
    const expectedProfile = { ...STORED_PREFERENCES, firstName: 'Anna' };

    expect(patchResponse.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(patchBody).toMatchObject(expectedProfile);
    expect(await readProfile(cookie)).toMatchObject(expectedProfile);
  });
});
