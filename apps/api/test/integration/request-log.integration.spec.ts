import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { REQUEST_TIMEOUT_MS } from '../helpers/api-process.js';
import { buildSessionSecretMap, createBuiltApi } from '../helpers/built-api.js';
import { BOOT_TIMEOUT_MS } from '../helpers/postgres-container.js';

const PROFILE_PATH = '/api/v1/users/me';
const CATEGORIES_PATH = '/api/v1/transaction-categories';
const TRANSACTIONS_PATH = '/api/v1/transactions';
const UNKNOWN_PATH = '/api/v1/no-such-route';
const OPERATOR = { email: 'operator@example.com', password: 'request-log-spec-password' };
const DISTINCTIVE_COOKIE_VALUE = 'distinctive-cookie-value';
const DISTINCTIVE_COOKIE = `spec-cookie=${DISTINCTIVE_COOKIE_VALUE}`;
const AUTHORIZATION_VALUE = 'distinctive-authorization-value';
const CLIENT_HEADER_VALUE = 'kept-client-header-value';
const UNHANDLED_EXCEPTION_CONTEXT = 'Unhandled exception';
const DISTINCTIVE_SEARCH = 'distinctive пошук';
const REDACTED_TEXT = '[Redacted]';
const LOG_TIMEOUT_MS = 10_000;

interface LogLine {
  context?: string;
  req?: {
    method: string;
    url: string;
    query?: Record<string, string>;
    headers: Record<string, string>;
  };
  res?: { statusCode: number; headers: Record<string, string> };
  responseTime?: number;
}

interface LoggedRequest {
  status: number;
  requestLine: LogLine | undefined;
  lineList: LogLine[];
}

const { start, stop, getApiProcess, runWithoutTable, signIn } = createBuiltApi(OPERATOR);
let sessionCookie = '';

const sendLoggedRequest = async (
  url: string,
  cookie: string,
  loggedUrl = url,
): Promise<LoggedRequest> => {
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
      .filter((line) => line.req?.url === loggedUrl);
  const findRequestLine = (): LogLine | undefined =>
    getLineList().find((line) => line.responseTime !== undefined);
  await getApiProcess().waitUntil(
    `the request line of ${loggedUrl}`,
    LOG_TIMEOUT_MS,
    () => findRequestLine() !== undefined,
  );

  return { status: response.status, requestLine: findRequestLine(), lineList: getLineList() };
};

const getLeakedNameList = (): string[] => {
  const output = getApiProcess().getOutput();
  const secretMap = {
    ...buildSessionSecretMap(sessionCookie),
    distinctiveCookie: DISTINCTIVE_COOKIE_VALUE,
    authorization: AUTHORIZATION_VALUE,
  };

  return Object.entries(secretMap)
    .filter(([, secret]) => output.includes(secret))
    .map(([name]) => name);
};

beforeAll(async () => {
  await start();
  sessionCookie = await signIn();
}, BOOT_TIMEOUT_MS);

afterAll(stop, BOOT_TIMEOUT_MS);

describe('the request log of the built API', () => {
  it('holds no cookie and no authorization value of a signed-in request', async () => {
    const { status, requestLine } = await sendLoggedRequest(
      `${PROFILE_PATH}?marker=signed-in`,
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
      const loggedRequest = await sendLoggedRequest(`${path}?marker=${marker}`, DISTINCTIVE_COOKIE);

      expect(loggedRequest.status).toBe(status);
      expect(getLeakedNameList()).toEqual([]);
    },
  );

  it('holds no cookie and no authorization value of an unhandled exception', async () => {
    const { status, lineList } = await runWithoutTable('transaction_categories', async () =>
      sendLoggedRequest(
        `${CATEGORIES_PATH}?marker=server-error`,
        `${sessionCookie}; ${DISTINCTIVE_COOKIE}`,
      ),
    );

    expect(status).toBe(HTTP_STATUS_CODE.InternalServerError);
    expect(lineList.map((line) => line.context)).toContain(UNHANDLED_EXCEPTION_CONTEXT);
    expect(getLeakedNameList()).toEqual([]);
  });

  it('holds the path, the page and the type of a search, but not its text', async () => {
    const encodedSearch = encodeURIComponent(DISTINCTIVE_SEARCH);
    const { status, requestLine } = await sendLoggedRequest(
      `${TRANSACTIONS_PATH}?search=${encodedSearch}&page=1&type=expense`,
      sessionCookie,
      `${TRANSACTIONS_PATH}?search=${REDACTED_TEXT}&page=1&type=expense`,
    );

    expect(status).toBe(HTTP_STATUS_CODE.Ok);
    expect(requestLine?.req?.query).toEqual({ search: REDACTED_TEXT, page: '1', type: 'expense' });
    const output = getApiProcess().getOutput();
    expect(output).not.toContain(encodedSearch);
    expect(output).not.toContain(DISTINCTIVE_SEARCH);
  });

  it('keeps the method, the URL, the status, the duration and the other headers', async () => {
    const { requestLine } = await sendLoggedRequest(
      `${PROFILE_PATH}?marker=kept`,
      DISTINCTIVE_COOKIE,
    );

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
