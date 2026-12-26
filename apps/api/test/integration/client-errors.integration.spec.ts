import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { HttpStatus } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { TRANSACTION_IMPORT_MAX_FILE_SIZE_BYTES } from '@supertool/config/src/api-limits/transaction-import';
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

const TRANSACTIONS_PATH = '/api/v1/transactions';
const IMPORT_PATH = '/api/v1/transactions/import';
const SUMMARY_PATH = '/api/v1/analytics/summary';

const JSON_BODY_LIMIT_BYTES = 2_097_152;
const RANGE_FROM_MISSING_DAY = 'dateFrom=2025-02-30&dateTo=2025-03-10';

const TRANSACTION_REQUEST = {
  type: 'expense',
  amount: '12.34',
  currency: 'UAH',
  categoryId: 'any-category',
  date: '2025-02-15',
};

interface ErrorBody {
  statusCode: number;
  code: string;
  details?: { messages?: string[] };
}

let container: StartedTestContainer | undefined = undefined;
let app: INestApplication | undefined = undefined;
let baseUrl = '';
let cookie = '';

const httpClient = createHttpClient(() => baseUrl);
const { getJson, postJson, readJson } = httpClient;
const { registerAndSignIn } = createAuthClient(httpClient);

const verifyClientError = async (response: Response, statusCode: number): Promise<void> => {
  expect(response.status).toBe(statusCode);
  expect(await readJson<ErrorBody>(response)).toMatchObject({
    statusCode,
    code: ErrorCode.ValidationError,
  });
};

const verifyOnlyMessage = async (response: Response, message: string): Promise<void> => {
  expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);

  const body = await readJson<ErrorBody>(response);

  expect(body.code).toBe(ErrorCode.ValidationError);
  expect(body.details?.messages).toEqual([message]);
};

beforeAll(async () => {
  container = await startPostgresContainer();
  const databaseUrl = buildDatabaseUrl(container);
  configureTestEnvironment(databaseUrl);
  await runMigrations(databaseUrl);
  ({ app, baseUrl } = await bootIntegrationApp());
  cookie = await registerAndSignIn(buildTestUser('client-errors'));
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  await stopIntegrationApp({ app, container });
});

describe('the error code of a rejected request over HTTP (Testcontainers Postgres)', () => {
  it('answers 413 VALIDATION_ERROR to an uploaded file above the limit', async () => {
    const formData = new FormData();
    formData.append(
      'file',
      new Blob([Buffer.alloc(TRANSACTION_IMPORT_MAX_FILE_SIZE_BYTES + 1)]),
      'transactions.csv',
    );

    const response = await fetch(`${baseUrl}${IMPORT_PATH}`, {
      method: 'POST',
      headers: { Cookie: cookie },
      body: formData,
    });

    await verifyClientError(response, HTTP_STATUS_CODE.PayloadTooLarge);
  });

  it('answers 413 VALIDATION_ERROR to a JSON body above the limit', async () => {
    const response = await postJson(
      TRANSACTIONS_PATH,
      { ...TRANSACTION_REQUEST, note: 'a'.repeat(JSON_BODY_LIMIT_BYTES) },
      cookie,
    );

    await verifyClientError(response, HTTP_STATUS_CODE.PayloadTooLarge);
  });

  it('answers 415 VALIDATION_ERROR to a JSON body with an unknown charset', async () => {
    const response = await fetch(`${baseUrl}${TRANSACTIONS_PATH}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=unknown', Cookie: cookie },
      body: JSON.stringify(TRANSACTION_REQUEST),
    });

    await verifyClientError(response, HttpStatus.UNSUPPORTED_MEDIA_TYPE);
  });
});

describe('the message of a date that does not exist over HTTP (Testcontainers Postgres)', () => {
  it('names the date of a new transaction', async () => {
    const response = await postJson(
      TRANSACTIONS_PATH,
      { ...TRANSACTION_REQUEST, date: '0000-01-01' },
      cookie,
    );

    await verifyOnlyMessage(response, 'date must be a calendar date');
  });

  it.each([TRANSACTIONS_PATH, SUMMARY_PATH])('names the start of the range of %s', async (path) => {
    const response = await getJson(`${path}?${RANGE_FROM_MISSING_DAY}`, cookie);

    await verifyOnlyMessage(response, 'dateFrom must be a calendar date');
  });
});
