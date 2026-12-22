import { describe, expect, it } from 'vitest';

import { AppError } from './app-error';
import { ErrorCode } from './error-codes';
import { HTTP_STATUS_CODE } from './http-status-code';

describe('AppError', () => {
  it('carries the code, message, status code, details and cause', () => {
    const cause = new TypeError('socket closed');
    const details = [{ field: 'name' }];

    const error = new AppError({
      code: ErrorCode.Conflict,
      message: 'Category has children',
      statusCode: HTTP_STATUS_CODE.Conflict,
      details,
      cause,
    });

    expect(error).toBeInstanceOf(Error);
    expect(error).toMatchObject({
      name: 'AppError',
      code: 'CONFLICT',
      message: 'Category has children',
      statusCode: 409,
    });
    expect(error.details).toBe(details);
    expect(error.cause).toBe(cause);
  });

  it('has no own cause when none is given', () => {
    const error = new AppError({ code: ErrorCode.NotFound, message: 'Not found' });

    expect(Object.hasOwn(error, 'cause')).toBe(false);
    expect(error.statusCode).toBeUndefined();
    expect(error.details).toBeUndefined();
  });
});
