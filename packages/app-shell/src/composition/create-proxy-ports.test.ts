import { describe, expect, it } from 'vitest';

import { createProxyPorts } from './create-proxy-ports';

const PAGE_URL = 'http://localhost:3000/dashboard';

describe('createProxyPorts', () => {
  it('builds the session-cookie check', () => {
    const { checkHasSessionCookie } = createProxyPorts();
    const headers = { cookie: 'better-auth.session_token=abc' };

    expect(checkHasSessionCookie(new Request(PAGE_URL, { headers }))).toBe(true);
    expect(checkHasSessionCookie(new Request(PAGE_URL))).toBe(false);
  });
});
