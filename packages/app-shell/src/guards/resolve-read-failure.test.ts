import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import { resolveReadFailure } from './resolve-read-failure';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));

vi.mock('next-intl/server', () => ({ getLocale: async () => 'uk' }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const redirectSignal = new Error('NEXT_REDIRECT');

describe('resolveReadFailure', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('sends a signed-out user to sign-in', async () => {
    redirect.mockImplementation(() => {
      throw redirectSignal;
    });
    const error = new AppError({ code: ErrorCode.Unauthorized, message: 'No session' });

    await expect(resolveReadFailure(error)).rejects.toBe(redirectSignal);
    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: 'uk' });
  });

  it.each([UNKNOWN_ERROR_CODE, ErrorCode.InternalError, ErrorCode.NotFound] as const)(
    'returns a failed read for %s',
    async (code) => {
      const error = new AppError({ code, message: 'failed' });

      expect(await resolveReadFailure(error)).toEqual({ status: 'error' });
      expect(redirect).not.toHaveBeenCalled();
    },
  );

  it('lets an error through that is not an AppError', async () => {
    const error = new TypeError('bug');

    await expect(resolveReadFailure(error)).rejects.toBe(error);
  });
});
