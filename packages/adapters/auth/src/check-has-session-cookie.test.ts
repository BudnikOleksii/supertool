import { describe, expect, it } from 'vitest';

import { checkHasSessionCookie } from './check-has-session-cookie';

const prepareRequest = (cookie?: string): Request =>
  new Request('http://localhost:3000/dashboard', {
    headers: cookie === undefined ? {} : { cookie },
  });

describe('checkHasSessionCookie', () => {
  it.each(['better-auth.session_token=abc', '__Secure-better-auth.session_token=abc'])(
    'finds the session cookie in %s',
    (cookie) => {
      expect(checkHasSessionCookie(prepareRequest(`NEXT_LOCALE=en; ${cookie}`))).toBe(true);
    },
  );

  it.each([undefined, 'NEXT_LOCALE=en', 'better-auth.session_data=abc'])(
    'finds no session in %s',
    (cookie) => {
      expect(checkHasSessionCookie(prepareRequest(cookie))).toBe(false);
    },
  );
});
