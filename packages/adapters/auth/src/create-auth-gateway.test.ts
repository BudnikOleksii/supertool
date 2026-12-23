import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';
import type { AuthGateway } from '@supertool/core/src/ports/auth-gateway';

import { createAuthGateway } from './create-auth-gateway';

const EMAIL = 'user@example.com';
const PASSWORD = 'supersecret123';
const NEW_PASSWORD = 'brandnewpass456';

const SIGN_UP_INPUT = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  name: 'Ada Lovelace',
  email: EMAIL,
  password: PASSWORD,
  locale: 'uk',
};

const report = vi.fn();
const fetchStub = vi.fn<typeof fetch>();

const prepareResponse = (status: number, body: unknown): Response =>
  Response.json(body, { status });

const createGateway = (): AuthGateway => createAuthGateway({ errorReporter: { report } });

const getSentRequest = () => {
  const [url, init] = fetchStub.mock.lastCall ?? [];

  return { url: String(url), method: init?.method, body: JSON.parse(String(init?.body)) };
};

const RESULT_OPERATION_LIST = [
  {
    operation: 'sign-in',
    path: '/api/v1/auth/sign-in/email',
    body: { email: EMAIL, password: PASSWORD },
    call: () => createGateway().signIn({ email: EMAIL, password: PASSWORD }),
  },
  {
    operation: 'sign-up',
    path: '/api/v1/auth/sign-up/email',
    body: SIGN_UP_INPUT,
    call: () => createGateway().signUp(SIGN_UP_INPUT),
  },
  {
    operation: 'change-password',
    path: '/api/v1/auth/change-password',
    body: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
    call: () =>
      createGateway().changePassword({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD }),
  },
];

describe('createAuthGateway', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchStub);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    report.mockReset();
    fetchStub.mockReset();
  });

  describe.each(RESULT_OPERATION_LIST)('$operation', ({ operation, path, body, call }) => {
    it('posts the input to the same-origin auth endpoint and resolves with ok', async () => {
      fetchStub.mockResolvedValue(prepareResponse(HTTP_STATUS_CODE.Ok, {}));

      await expect(call()).resolves.toEqual({ ok: true });

      expect(getSentRequest()).toEqual({
        url: `${globalThis.location.origin}${path}`,
        method: 'POST',
        body,
      });
      expect(report).not.toHaveBeenCalled();
    });

    it('returns the code of an expected failure without a report', async () => {
      fetchStub.mockResolvedValue(
        prepareResponse(HTTP_STATUS_CODE.Unauthorized, { code: 'INVALID_PASSWORD' }),
      );

      await expect(call()).resolves.toEqual({ ok: false, code: 'INVALID_PASSWORD' });

      expect(report).not.toHaveBeenCalled();
    });

    it.each([{ message: 'Too many requests.' }, { code: 'INVALID_PASSWORD' }])(
      'returns TOO_MANY_REQUESTS for the rate-limit status, whatever the body %j says',
      async (responseBody) => {
        fetchStub.mockResolvedValue(
          prepareResponse(HTTP_STATUS_CODE.TooManyRequests, responseBody),
        );

        await expect(call()).resolves.toEqual({ ok: false, code: 'TOO_MANY_REQUESTS' });
      },
    );

    it('returns UNKNOWN for an error response that is not JSON', async () => {
      fetchStub.mockResolvedValue(
        new Response('Internal Server Error', { status: HTTP_STATUS_CODE.InternalServerError }),
      );

      await expect(call()).resolves.toEqual({ ok: false, code: 'UNKNOWN' });
    });

    it('reports a network rejection without credentials and returns UNKNOWN', async () => {
      const networkError = new TypeError('Failed to fetch');
      fetchStub.mockRejectedValue(networkError);

      await expect(call()).resolves.toEqual({ ok: false, code: 'UNKNOWN' });

      expect(report.mock.calls).toEqual([[networkError, { scope: 'auth', operation }]]);
    });
  });

  it('leaves out a last name and a locale that were not given', async () => {
    fetchStub.mockResolvedValue(prepareResponse(HTTP_STATUS_CODE.Ok, {}));
    const input = { firstName: 'Ada', name: 'Ada', email: EMAIL, password: PASSWORD };

    await createGateway().signUp(input);

    expect(getSentRequest().body).toEqual(input);
  });

  describe('signOut', () => {
    it('posts to the sign-out endpoint', async () => {
      fetchStub.mockResolvedValue(prepareResponse(HTTP_STATUS_CODE.Ok, { success: true }));

      await createGateway().signOut();

      expect(getSentRequest()).toEqual({
        url: `${globalThis.location.origin}/api/v1/auth/sign-out`,
        method: 'POST',
        body: {},
      });
      expect(report).not.toHaveBeenCalled();
    });

    it('resolves and reports a network rejection', async () => {
      const networkError = new TypeError('Failed to fetch');
      fetchStub.mockRejectedValue(networkError);

      await expect(createGateway().signOut()).resolves.toBeUndefined();

      expect(report.mock.calls).toEqual([[networkError, { scope: 'auth', operation: 'sign-out' }]]);
    });

    it('resolves and reports an error response with its status', async () => {
      fetchStub.mockResolvedValue(
        prepareResponse(HTTP_STATUS_CODE.InternalServerError, { code: 'FAILED_TO_DELETE_SESSION' }),
      );

      await expect(createGateway().signOut()).resolves.toBeUndefined();

      expect(report).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          name: 'AppError',
          message: 'Sign-out failed: FAILED_TO_DELETE_SESSION',
          statusCode: HTTP_STATUS_CODE.InternalServerError,
        }),
        { scope: 'auth', operation: 'sign-out' },
      );
    });
  });
});
