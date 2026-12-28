import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { parseEnv } from '../../src/app/env.schema.js';
import { generateId } from '../../src/database/generate-id.js';
import { buildTestUser, extractSessionCookie } from '../helpers/auth-client.js';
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

interface StoredNames {
  firstName: string | null;
  lastName: string | null;
  name: string;
}

interface RowCounts {
  users: number;
  accounts: number;
  sessions: number;
}

const SIGN_UP_PATH = '/api/v1/auth/sign-up/email';
const PROFILE_PATH = '/api/v1/users/me';
const MISSING_FIELD_CODE = 'MISSING_FIELD';

const VALID_NAMES = { firstName: 'Ann', lastName: 'Smith' };
const LONGEST_NAME = 'a'.repeat(NAME_MAX_LENGTH);
const TOO_LONG_NAME = 'a'.repeat(NAME_MAX_LENGTH + 1);
const LONGEST_EMOJI_NAME = '😀'.repeat(NAME_MAX_LENGTH);
const TOO_LONG_EMOJI_NAME = '😀'.repeat(NAME_MAX_LENGTH + 1);
const NUL_NAME = 'a\u0000b';
const FAR_TOO_LONG_LENGTH = 10_000;
const FAR_TOO_LONG_DISPLAY_NAME = 'x'.repeat(FAR_TOO_LONG_LENGTH);

const { Ok, BadRequest } = HTTP_STATUS_CODE;

const REFUSED_NAME_LIST = [
  { field: 'firstName', kind: 'missing', value: undefined, code: MISSING_FIELD_CODE },
  { field: 'firstName', kind: 'null', value: null, code: ErrorCode.ValidationError },
  { field: 'firstName', kind: 'empty', value: '', code: ErrorCode.ValidationError },
  { field: 'firstName', kind: 'only spaces', value: '   ', code: ErrorCode.ValidationError },
  { field: 'firstName', kind: 'too long', value: TOO_LONG_NAME, code: ErrorCode.ValidationError },
  { field: 'firstName', kind: 'with U+0000', value: NUL_NAME, code: ErrorCode.ValidationError },
  { field: 'firstName', kind: 'a number', value: 1, code: ErrorCode.ValidationError },
  { field: 'lastName', kind: 'too long', value: TOO_LONG_NAME, code: ErrorCode.ValidationError },
  { field: 'lastName', kind: 'with U+0000', value: NUL_NAME, code: ErrorCode.ValidationError },
  { field: 'lastName', kind: 'a number', value: 1, code: ErrorCode.ValidationError },
];

const COMPARED_NAME_LIST = [
  { kind: '100 characters', value: LONGEST_NAME, firstName: Ok, lastName: Ok },
  { kind: '101 characters', value: TOO_LONG_NAME, firstName: BadRequest, lastName: BadRequest },
  {
    kind: '100 characters with spaces around them',
    value: `  ${LONGEST_NAME} `,
    firstName: Ok,
    lastName: Ok,
  },
  { kind: '100 emojis', value: LONGEST_EMOJI_NAME, firstName: Ok, lastName: Ok },
  { kind: '101 emojis', value: TOO_LONG_EMOJI_NAME, firstName: BadRequest, lastName: BadRequest },
  { kind: 'an empty text', value: '', firstName: BadRequest, lastName: Ok },
  { kind: 'only spaces', value: '   ', firstName: BadRequest, lastName: Ok },
  { kind: 'null', value: null, firstName: BadRequest, lastName: Ok },
  { kind: 'U+0000', value: NUL_NAME, firstName: BadRequest, lastName: BadRequest },
  { kind: 'U+0001', value: 'a\u0001b', firstName: Ok, lastName: Ok },
  { kind: 'spaces inside the name', value: 'van   Dyke', firstName: Ok, lastName: Ok },
  { kind: 'a number', value: 1, firstName: BadRequest, lastName: BadRequest },
].flatMap(({ kind, value, firstName, lastName }) => [
  { field: 'firstName', kind, value, status: firstName },
  { field: 'lastName', kind, value, status: lastName },
]);

let container: StartedTestContainer | undefined = undefined;
let pool: Pool | undefined = undefined;
let app: INestApplication | undefined = undefined;
let baseUrl = '';

const { readJson, postJson, patchJson } = createHttpClient(() => baseUrl);

const getPool = (): Pool => {
  if (!pool) {
    throw new Error('Postgres pool is not initialised');
  }
  return pool;
};

const buildEmail = (): string => `names-${generateId()}@example.com`;

const signUpWith = async (email: string, fields: object): Promise<Response> =>
  postJson(SIGN_UP_PATH, { ...buildTestUser('names'), ...VALID_NAMES, email, ...fields });

const loadStoredNamesList = async (email: string): Promise<StoredNames[]> => {
  const { rows } = await getPool().query<StoredNames>(
    'SELECT first_name AS "firstName", last_name AS "lastName", name FROM users WHERE email = $1',
    [email],
  );
  return rows;
};

const countRows = async (): Promise<RowCounts | undefined> => {
  const { rows } = await getPool().query<RowCounts>(
    `SELECT (SELECT COUNT(*)::int FROM users) AS users,
            (SELECT COUNT(*)::int FROM accounts) AS accounts,
            (SELECT COUNT(*)::int FROM sessions) AS sessions`,
  );
  return rows[0];
};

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

describe('the names of a sign-up (Testcontainers Postgres)', () => {
  it('are stored trimmed, with a display name composed from them', async () => {
    const email = buildEmail();

    const response = await signUpWith(email, { firstName: '  Ann ', lastName: ' Smith  ' });

    expect(response.status).toBe(Ok);
    expect(await loadStoredNamesList(email)).toEqual([{ ...VALID_NAMES, name: 'Ann Smith' }]);
  });

  it('hold no last name when it is only spaces', async () => {
    const email = buildEmail();

    const response = await signUpWith(email, { lastName: '  ' });

    expect(response.status).toBe(Ok);
    expect(await loadStoredNamesList(email)).toEqual([
      { firstName: 'Ann', lastName: null, name: 'Ann' },
    ]);
  });

  it.each([
    ['different', 'Somebody Else'],
    ['far too long', FAR_TOO_LONG_DISPLAY_NAME],
  ])('replace a display name of the request that is %s', async (_case, name) => {
    const email = buildEmail();

    const response = await signUpWith(email, { name });

    expect(response.status).toBe(Ok);
    expect(await loadStoredNamesList(email)).toEqual([{ ...VALID_NAMES, name: 'Ann Smith' }]);
  });

  it.each(REFUSED_NAME_LIST)(
    'are refused when $field is $kind, and nothing is created',
    async ({ field, value, code }) => {
      const email = buildEmail();
      const rowCounts = await countRows();

      const response = await signUpWith(email, { [field]: value });

      expect(response.status).toBe(BadRequest);
      expect(await readJson(response)).toEqual({ code, message: expect.stringContaining(field) });
      expect(response.headers.getSetCookie()).toEqual([]);
      expect(await loadStoredNamesList(email)).toEqual([]);
      expect(await countRows()).toEqual(rowCounts);
    },
  );
});

describe('sign-up and PATCH /users/me (Testcontainers Postgres)', () => {
  it.each(COMPARED_NAME_LIST)(
    'both answer $status to a $field of $kind',
    async ({ field, value, status }) => {
      const profileEmail = buildEmail();
      const signUpEmail = buildEmail();
      const cookie = extractSessionCookie(await signUpWith(profileEmail, {}));

      const patchResponse = await patchJson(PROFILE_PATH, { [field]: value }, cookie);
      const signUpResponse = await signUpWith(signUpEmail, { [field]: value });

      expect({ patch: patchResponse.status, signUp: signUpResponse.status }).toEqual({
        patch: status,
        signUp: status,
      });

      const patchedNamesList = await loadStoredNamesList(profileEmail);

      expect(await loadStoredNamesList(signUpEmail)).toEqual(status === Ok ? patchedNamesList : []);
    },
  );
});

describe('the operator that the API creates (Testcontainers Postgres)', () => {
  it.each([
    ['is longer than the limit of a name', TOO_LONG_NAME],
    ['has two spaces between its words', 'Ann  Smith'],
  ])('keeps a configured name that %s', async (_case, operatorName) => {
    const { seedOperator } = await import('../../src/database/seeds/seed-operator.js');
    const email = buildEmail();

    await seedOperator({
      db: drizzle(getPool()),
      env: { ...parseEnv(), SEED_OPERATOR_EMAIL: email, SEED_OPERATOR_NAME: operatorName },
    });

    expect(await loadStoredNamesList(email)).toMatchObject([{ name: operatorName }]);
  });
});
