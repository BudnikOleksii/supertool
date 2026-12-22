import { describe, expect, it } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from './app-error';
import { convertToAppError } from './convert-to-app-error';
import { ErrorCode } from './error-codes';

describe('convertToAppError', () => {
  it('returns an AppError as it is', () => {
    const error = new AppError({ code: ErrorCode.Forbidden, message: 'No access' });

    expect(convertToAppError(error)).toBe(error);
  });

  it('wraps another error as UNKNOWN, keeping its message and the original as the cause', () => {
    const cause = new TypeError('fetch failed');
    const error = convertToAppError(cause);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: UNKNOWN_ERROR_CODE, message: 'fetch failed' });
    expect(error.cause).toBe(cause);
  });

  it('uses a thrown string as the message', () => {
    expect(convertToAppError('boom')).toMatchObject({ code: UNKNOWN_ERROR_CODE, message: 'boom' });
  });

  it.each([undefined, null, false, { reason: 'x' }])('gives %s a generic message', (thrown) => {
    const error = convertToAppError(thrown);

    expect(error).toMatchObject({ code: UNKNOWN_ERROR_CODE, message: 'Unknown error' });
    expect(error.cause).toBe(thrown);
  });
});
