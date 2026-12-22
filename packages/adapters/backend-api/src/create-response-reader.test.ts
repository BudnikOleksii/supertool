import { inspect } from 'node:util';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CreateTransactionDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import type { ErrorReporter } from '@supertool/core/src/ports/error-reporter';

import { createBackendApi } from './create-backend-api';
import { respondJson, respondText, startTestServer } from './testing/start-test-server';

const HTML_PAGE = '<html>Bad gateway</html>';
const PROFILE_CONTEXT = { scope: 'backend-api', method: 'GET', path: '/api/v1/users/me' };

const PRIVATE_TRANSACTION_BODY: CreateTransactionDto = {
  type: 'expense',
  amount: '1.10',
  currency: 'UAH',
  categoryId: 'private-category',
  date: '2025-02-03',
  note: 'private-note',
};

const server = await startTestServer();
const closedServer = await startTestServer();
await closedServer.close();

const report = vi.fn<ErrorReporter['report']>();

const createApi = (apiUrl = server.origin): BackendApi =>
  createBackendApi({ apiUrl, cookieHeader: 'session=private-cookie', errorReporter: { report } });

const catchAppError = async (pending: Promise<unknown>): Promise<AppError> => {
  const [outcome] = await Promise.allSettled([pending]);
  const reason: unknown = outcome.status === 'rejected' ? outcome.reason : undefined;

  expect(reason).toBeInstanceOf(AppError);

  return reason as AppError;
};

beforeEach(() => {
  report.mockReset();
});

afterAll(async () => {
  await server.close();
});

describe('an error answer of the API', () => {
  it.each([
    { statusCode: HTTP_STATUS_CODE.BadRequest, code: ErrorCode.ValidationError },
    { statusCode: HTTP_STATUS_CODE.Unauthorized, code: ErrorCode.Unauthorized },
    { statusCode: HTTP_STATUS_CODE.Forbidden, code: ErrorCode.Forbidden },
    { statusCode: HTTP_STATUS_CODE.NotFound, code: ErrorCode.NotFound },
    { statusCode: HTTP_STATUS_CODE.Conflict, code: ErrorCode.Conflict },
    { statusCode: HTTP_STATUS_CODE.PayloadTooLarge, code: ErrorCode.InternalError },
    { statusCode: HTTP_STATUS_CODE.UnprocessableEntity, code: ErrorCode.UnprocessableEntity },
    { statusCode: HTTP_STATUS_CODE.TooManyRequests, code: ErrorCode.TooManyRequests },
  ])('maps a $statusCode $code one to one and does not report it', async ({ statusCode, code }) => {
    const body = {
      statusCode,
      code,
      message: 'Refused',
      details: { rowErrorList: ['Row 2: bad amount'] },
    };
    server.respondWith(respondJson(body, statusCode));

    const error = await catchAppError(createApi().users.me());

    expect(error).toMatchObject(body);
    expect(Object.hasOwn(error, 'cause')).toBe(false);
    expect(report).not.toHaveBeenCalled();
  });

  it('has no details when the API sends none', async () => {
    const body = {
      statusCode: HTTP_STATUS_CODE.NotFound,
      code: ErrorCode.NotFound,
      message: 'Not found',
    };
    server.respondWith(respondJson(body, body.statusCode));

    const error = await catchAppError(createApi().transactions.remove('id'));

    expect(error).toMatchObject({ ...body, details: undefined });
  });

  it('maps a refused export like every other call', async () => {
    const body = {
      statusCode: HTTP_STATUS_CODE.BadRequest,
      code: ErrorCode.ValidationError,
      message: 'Bad range',
    };
    server.respondWith(respondJson(body, body.statusCode));

    const error = await catchAppError(createApi().transactions.export({ format: 'csv' }));

    expect(error).toMatchObject(body);
  });

  it('maps a 500 one to one and reports it once', async () => {
    const body = {
      statusCode: HTTP_STATUS_CODE.InternalServerError,
      code: ErrorCode.InternalError,
      message: 'Internal server error',
    };
    server.respondWith(respondJson(body, body.statusCode));

    const error = await catchAppError(createApi().users.me());

    expect(error).toMatchObject(body);
    expect(report.mock.calls).toEqual([[error, PROFILE_CONTEXT]]);
  });
});

describe('an answer outside the contract', () => {
  it.each([
    {
      name: 'an HTML page',
      statusCode: HTTP_STATUS_CODE.ServiceUnavailable,
      prepareRespond: (statusCode: number) => respondText(HTML_PAGE, statusCode),
      cause: HTML_PAGE,
    },
    {
      name: 'a 4xx in plain text',
      statusCode: HTTP_STATUS_CODE.NotFound,
      prepareRespond: (statusCode: number) => respondText('Not here', statusCode),
      cause: 'Not here',
    },
    {
      name: 'an empty body',
      statusCode: HTTP_STATUS_CODE.ServiceUnavailable,
      prepareRespond: (statusCode: number) => respondText('', statusCode),
      cause: {},
    },
    {
      name: 'a body of another shape',
      statusCode: HTTP_STATUS_CODE.ServiceUnavailable,
      prepareRespond: (statusCode: number) =>
        respondJson({ status: 'degraded', database: 'down' }, statusCode),
      cause: { status: 'degraded', database: 'down' },
    },
    {
      name: 'an unknown code',
      statusCode: HTTP_STATUS_CODE.Conflict,
      prepareRespond: (statusCode: number) =>
        respondJson({ statusCode: 409, code: 'NEW', message: 'No' }, statusCode),
      cause: { statusCode: 409, code: 'NEW', message: 'No' },
    },
  ])(
    'turns a $statusCode with $name into UNKNOWN and reports it once',
    async ({ statusCode, prepareRespond, cause }) => {
      server.respondWith(prepareRespond(statusCode));

      const error = await catchAppError(createApi().users.me());

      expect(error).toMatchObject({ code: UNKNOWN_ERROR_CODE, statusCode });
      expect(error.cause).toEqual(cause);
      expect(report.mock.calls).toEqual([[error, PROFILE_CONTEXT]]);
    },
  );

  it.each([
    { name: 'HTML', respond: respondText(HTML_PAGE, HTTP_STATUS_CODE.Ok) },
    { name: 'cut JSON', respond: respondText('{"id":', HTTP_STATUS_CODE.Ok) },
    { name: 'no body', respond: respondText('', HTTP_STATUS_CODE.Ok) },
    { name: 'null', respond: respondJson(null) },
    { name: 'a bare string', respond: respondJson('ok') },
  ])('turns a 200 with $name into UNKNOWN and reports it once', async ({ respond }) => {
    server.respondWith(respond);

    const error = await catchAppError(createApi().users.me());

    expect(error).toMatchObject({ code: UNKNOWN_ERROR_CODE, statusCode: HTTP_STATUS_CODE.Ok });
    expect(error.cause).toBeInstanceOf(Error);
    expect(report.mock.calls).toEqual([[error, PROFILE_CONTEXT]]);
  });

  it('does not take an HTML page for a successful delete', async () => {
    server.respondWith(respondText(HTML_PAGE, HTTP_STATUS_CODE.Ok));

    const error = await catchAppError(createApi().users.deleteMe());

    expect(error).toMatchObject({ code: UNKNOWN_ERROR_CODE, statusCode: HTTP_STATUS_CODE.Ok });
    expect(report).toHaveBeenCalledOnce();
  });

  it('turns a connection that breaks inside the body into UNKNOWN and reports it once', async () => {
    server.respondWith((response) => {
      response.writeHead(HTTP_STATUS_CODE.Ok, { 'Content-Length': '100' });
      response.write('{"id":', () => response.destroy());
    });

    const error = await catchAppError(createApi().users.me());

    expect(error.code).toBe(UNKNOWN_ERROR_CODE);
    expect(error.cause).toBeInstanceOf(Error);
    expect(report.mock.calls).toEqual([[error, PROFILE_CONTEXT]]);
  });
});

describe('a request without an answer', () => {
  it.each<{ name: string; call: (api: BackendApi) => Promise<unknown> }>([
    { name: 'a read', call: (api) => api.users.me() },
    { name: 'a delete', call: (api) => api.users.deleteMe() },
    { name: 'an upload', call: (api) => api.transactions.importPreview(new File([], 'a.csv')) },
    { name: 'an export', call: (api) => api.transactions.export({ format: 'csv' }) },
  ])('turns a network failure of $name into UNKNOWN and reports it once', async ({ call }) => {
    const error = await catchAppError(call(createApi(closedServer.origin)));

    expect(error).toMatchObject({ code: UNKNOWN_ERROR_CODE, statusCode: undefined });
    expect(error.cause).toBeInstanceOf(TypeError);
    expect(report).toHaveBeenCalledOnce();
    expect(report).toHaveBeenCalledWith(error, expect.objectContaining({ scope: 'backend-api' }));
  });

  it('reports a request that could not be built without a path', async () => {
    const error = await catchAppError(createApi('not a url').users.me());

    expect(error.code).toBe(UNKNOWN_ERROR_CODE);
    expect(report.mock.calls).toEqual([[error, { scope: 'backend-api' }]]);
  });
});

describe('a cookie that cannot be sent', () => {
  it('fails the call, not the creation of the client, and is reported without its value', async () => {
    const api = createBackendApi({
      apiUrl: server.origin,
      cookieHeader: 'session=private-cookie\nnext=1',
      errorReporter: { report },
    });

    const error = await catchAppError(api.users.me());

    expect(error.code).toBe(UNKNOWN_ERROR_CODE);
    expect(report).toHaveBeenCalledOnce();
    expect(inspect(report.mock.calls, { depth: null, showHidden: true })).not.toContain('private-');
  });
});

describe('the report', () => {
  it('never holds the cookie, the query or the request body', async () => {
    const offlineApi = createApi(closedServer.origin);
    server.respondWith(respondText(HTML_PAGE, HTTP_STATUS_CODE.ServiceUnavailable));

    await catchAppError(offlineApi.transactions.create(PRIVATE_TRANSACTION_BODY));
    await catchAppError(offlineApi.transactions.findAll({ search: 'private-search' }));
    await catchAppError(createApi().transactions.create(PRIVATE_TRANSACTION_BODY));

    const reportedText = inspect(report.mock.calls, { depth: null, showHidden: true });

    expect(reportedText).toContain('/api/v1/transactions');
    expect(reportedText).not.toContain('private-');
  });
});
