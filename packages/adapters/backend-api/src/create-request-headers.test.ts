import { inspect } from 'node:util';
import { describe, expect, it } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';

import { createRequestHeaders } from './create-request-headers';

const SECRET = 'secret-token';

const catchError = (run: () => unknown): unknown => {
  try {
    return run();
  } catch (error) {
    return error;
  }
};

describe('createRequestHeaders', () => {
  it('forwards the cookie header as it is', () => {
    expect([...createRequestHeaders('a=1; b=%D1%97')]).toEqual([['cookie', 'a=1; b=%D1%97']]);
  });

  it.each([
    ['a line break', `session=${SECRET}\nnext=1`],
    ['a character outside Latin-1', `session=${SECRET}ї`],
  ])('throws an AppError without the cookie value for %s', (_name, cookieHeader) => {
    const error = catchError(() => createRequestHeaders(cookieHeader));

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: UNKNOWN_ERROR_CODE });
    expect(inspect(error, { depth: null })).not.toContain(SECRET);
  });
});
