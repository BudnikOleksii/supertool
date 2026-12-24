import type { StartedTestContainer } from 'testcontainers';

import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import type { ApiProcess } from '../helpers/api-process.js';
import type { ApiBuild } from '../helpers/build-api.js';

import { REQUEST_TIMEOUT_MS, startApiProcess } from '../helpers/api-process.js';
import { extractSessionCookie } from '../helpers/auth-client.js';
import { buildApi } from '../helpers/build-api.js';
import { stopIntegrationApp } from '../helpers/integration-app.js';
import {
  BOOT_TIMEOUT_MS,
  buildDatabaseUrl,
  startPostgresContainer,
} from '../helpers/postgres-container.js';

const PROFILE_PATH = '/api/v1/users/me';
const CATEGORIES_PATH = '/api/v1/transaction-categories';
const UNKNOWN_PATH = '/api/v1/no-such-route';
const OPERATOR = { email: 'operator@example.com', password: 'request-log-spec-password' };
const DISTINCTIVE_COOKIE_VALUE = 'distinctive-cookie-value';
const DISTINCTIVE_COOKIE = `spec-cookie=${DISTINCTIVE_COOKIE_VALUE}`;
const AUTHORIZATION_VALUE = 'distinctive-authorization-value';
const CLIENT_HEADER_VALUE = 'kept-client-header-value';
const UNHANDLED_EXCEPTION_CONTEXT = 'Unhandled exception';
const REDACTED_TEXT = '[Redacted]';
const LOG_TIMEOUT_MS = 10_000;

interface LogLine {
  context?: string;
  req?: { method: string; url: string; headers: Record<string, string> };
  res?: { statusCode: number; headers: Record<string, string> };
  responseTime?: number;
}

interface LoggedRequest {
  status: number;
  requestLine: LogLine | undefined;
  lineList: LogLine[];
}

let container: StartedTestContainer | undefined = undefined;
let adminPool: Pool | undefined = undefined;
let apiBuild: ApiBuild | undefined = undefined;
let apiProcess: ApiProcess | undefined = undefined;
let sessionCookie = '';

const getApiProcess = (): ApiProcess => {
  if (apiProcess === undefined) {
    throw new Error('the API process has not been started');
  }

  return apiProcess;
};

const signIn = async (): Promise<string> => {
  const response = await getApiProcess().signInAsOperator();
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

  return extractSessionCookie(response);
};

const sendLoggedRequest = async (
  path: string,
  marker: string,
  cookie: string,
): Promise<LoggedRequest> => {
  const url = `${path}?marker=${marker}`;
  const response = await fetch(`${getApiProcess().baseUrl}${url}`, {
    headers: {
      Cookie: cookie,
      Authorization: `Bearer ${AUTHORIZATION_VALUE}`,
      'X-Spec-Header': CLIENT_HEADER_VALUE,
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  await response.text();

  const getLineList = (): LogLine[] =>
    getApiProcess()
      .getLogLineList<LogLine>()
      .filter((line) => line.req?.url === url);
  const findRequestLine = (): LogLine | undefined =>
    getLineList().find((line) => line.responseTime !== undefined);
  await getApiProcess().waitUntil(
    `the request line of ${url}`,
    LOG_TIMEOUT_MS,
    () => findRequestLine() !== undefined,
  );

  return { status: response.status, requestLine: findRequestLine(), lineList: getLineList() };
};

const getLeakedNameList = (): string[] => {
  const output = getApiProcess().getOutput();
  const encodedSession = sessionCookie.slice(sessionCookie.indexOf('=') + 1);
  expect(encodedSession).not.toBe('');
  const secretMap = {
    encodedSession,
    decodedSession: decodeURIComponent(encodedSession),
    distinctiveCookie: DISTINCTIVE_COOKIE_VALUE,
    authorization: AUTHORIZATION_VALUE,
  };

  return Object.entries(secretMap)
    .filter(([, secret]) => output.includes(secret))
    .map(([name]) => name);
};

const queryAsAdmin = async (query: string): Promise<void> => {
  if (adminPool === undefined) {
    throw new Error('the admin pool is not open');
  }
  await adminPool.query(query);
};

const sendRequestWithoutCategoriesTable = async (): Promise<LoggedRequest> => {
  await queryAsAdmin('ALTER TABLE transaction_categories RENAME TO hidden_categories');
  try {
    return await sendLoggedRequest(
      CATEGORIES_PATH,
      'server-error',
      `${sessionCookie}; ${DISTINCTIVE_COOKIE}`,
    );
  } finally {
    await queryAsAdmin('ALTER TABLE hidden_categories RENAME TO transaction_categories');
  }
};

beforeAll(async () => {
  container = await startPostgresContainer();
  const databaseUrl = buildDatabaseUrl(container);
  adminPool = new Pool({ connectionString: databaseUrl, query_timeout: REQUEST_TIMEOUT_MS });
  apiBuild = await buildApi();
  apiProcess = await startApiProcess({
    outputDirectory: apiBuild.outputDirectory,
    nodeEnv: 'development',
    databaseUrl,
    operator: OPERATOR,
  });
  await apiProcess.waitUntilHealthy();
  sessionCookie = await signIn();
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  try {
    await apiProcess?.stop();
  } finally {
    try {
      await stopIntegrationApp({ container, poolList: [adminPool] });
    } finally {
      await apiBuild?.remove();
    }
  }
}, BOOT_TIMEOUT_MS);

describe('the request log of the built API', () => {
  it('holds no cookie and no authorization value of a signed-in request', async () => {
    const { status, requestLine } = await sendLoggedRequest(
      PROFILE_PATH,
      'signed-in',
      `${sessionCookie}; ${DISTINCTIVE_COOKIE}`,
    );

    expect(status).toBe(HTTP_STATUS_CODE.Ok);
    expect(getLeakedNameList()).toEqual([]);
    expect(requestLine?.req?.headers).toMatchObject({
      cookie: REDACTED_TEXT,
      authorization: REDACTED_TEXT,
    });
  });

  it.each([
    { path: PROFILE_PATH, marker: 'unauthorized', status: HTTP_STATUS_CODE.Unauthorized },
    { path: UNKNOWN_PATH, marker: 'not-found', status: HTTP_STATUS_CODE.NotFound },
  ])(
    'holds no cookie and no authorization value of a request that ends with $status',
    async ({ path, marker, status }) => {
      const loggedRequest = await sendLoggedRequest(path, marker, DISTINCTIVE_COOKIE);

      expect(loggedRequest.status).toBe(status);
      expect(getLeakedNameList()).toEqual([]);
    },
  );

  it('holds no cookie and no authorization value of an unhandled exception', async () => {
    const { status, lineList } = await sendRequestWithoutCategoriesTable();

    expect(status).toBe(HTTP_STATUS_CODE.InternalServerError);
    expect(lineList.map((line) => line.context)).toContain(UNHANDLED_EXCEPTION_CONTEXT);
    expect(getLeakedNameList()).toEqual([]);
  });

  it('keeps the method, the URL, the status, the duration and the other headers', async () => {
    const { requestLine } = await sendLoggedRequest(PROFILE_PATH, 'kept', DISTINCTIVE_COOKIE);

    expect(requestLine).toMatchObject({
      req: {
        method: 'GET',
        url: `${PROFILE_PATH}?marker=kept`,
        headers: { 'x-spec-header': CLIENT_HEADER_VALUE },
      },
      res: {
        statusCode: HTTP_STATUS_CODE.Unauthorized,
        headers: { 'content-type': expect.stringContaining('application/json') },
      },
      responseTime: expect.any(Number),
    });
  });
});
