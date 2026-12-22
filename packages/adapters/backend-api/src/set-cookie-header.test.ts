import { inspect } from 'node:util';
import { describe, expect, it } from 'vitest';

import { setCookieHeader } from './set-cookie-header';

const SECRET = 'secret-token';
const URL = 'http://api.internal/api/v1/users/me';

const catchError = (run: () => unknown): unknown => {
  try {
    return run();
  } catch (error) {
    return error;
  }
};

describe('setCookieHeader', () => {
  it('forwards the cookie header as it is', () => {
    const request = setCookieHeader(new Request(URL), 'a=1; b=%D1%97');

    expect(request.headers.get('cookie')).toBe('a=1; b=%D1%97');
  });

  it.each([
    ['a line break', `session=${SECRET}\nnext=1`],
    ['a character outside Latin-1', `session=${SECRET}ї`],
  ])('throws an error without the cookie value for %s', (_name, cookieHeader) => {
    const error = catchError(() => setCookieHeader(new Request(URL), cookieHeader));

    expect(error).toBeInstanceOf(TypeError);
    expect(inspect(error, { depth: null })).not.toContain(SECRET);
  });
});
