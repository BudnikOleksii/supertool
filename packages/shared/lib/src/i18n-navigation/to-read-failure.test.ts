import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import { toReadFailure } from './to-read-failure';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));

vi.mock('./navigation', () => ({ redirect }));

const redirectSignal = new Error('NEXT_REDIRECT');

describe('toReadFailure', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('sends a signed-out user to sign-in', () => {
    redirect.mockImplementation(() => {
      throw redirectSignal;
    });
    const error = new AppError({ code: ErrorCode.Unauthorized, message: 'No session' });

    expect(() => toReadFailure(error, 'uk')).toThrow(redirectSignal);
    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: 'uk' });
  });

  it.each([UNKNOWN_ERROR_CODE, ErrorCode.InternalError, ErrorCode.NotFound] as const)(
    'returns a failed read for %s',
    (code) => {
      expect(toReadFailure(new AppError({ code, message: 'failed' }), 'uk')).toEqual({
        status: 'error',
      });
      expect(redirect).not.toHaveBeenCalled();
    },
  );

  it('lets an error through that is not an AppError', () => {
    const error = new TypeError('bug');

    expect(() => toReadFailure(error, 'uk')).toThrow(error);
  });
});
