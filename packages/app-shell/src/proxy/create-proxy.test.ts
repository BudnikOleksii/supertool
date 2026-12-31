import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createProxy } from './create-proxy';

const { checkHasSessionCookie } = vi.hoisted(() => ({ checkHasSessionCookie: vi.fn() }));

vi.mock('next-intl/middleware', () => ({ default: () => () => new Response() }));
vi.mock('@supertool/lib/src/i18n-navigation/routing', () => ({ routing: {} }));
vi.mock('../composition/create-proxy-ports', () => ({
  createProxyPorts: () => ({ checkHasSessionCookie }),
}));

const proxy = createProxy({ publicPathList: ['/'] });
const proxyWithoutLanding = createProxy({ publicPathList: [] });

const ORIGIN = 'http://localhost:3000';
const ACTION_HEADERS = { 'next-action': 'action-id' };

const prepareProxyParams = (path: string, init?: RequestInit) => {
  const url = `${ORIGIN}${path}`;
  const request = Object.assign(new Request(url, init), { nextUrl: new URL(url) });

  return [request] as unknown as Parameters<typeof proxy>;
};

const getRedirectPath = (path: string, init?: RequestInit) => {
  const location = proxy(...prepareProxyParams(path, init)).headers.get('location');

  return location === null ? undefined : new URL(location).pathname;
};

describe('createProxy', () => {
  beforeEach(() => {
    checkHasSessionCookie.mockReturnValue(false);
  });

  it('redirects a protected page without a session cookie to sign-in in the same locale', () => {
    expect(getRedirectPath('/dashboard')).toBe('/sign-in');
    expect(getRedirectPath('/uk/transactions/new')).toBe('/uk/sign-in');
  });

  it.each(['/', '/sign-in', '/uk/sign-up'])('lets the public path %s through', (path) => {
    expect(getRedirectPath(path)).toBeUndefined();
  });

  it.each([
    ['/', '/sign-in'],
    ['/uk', '/uk/sign-in'],
  ])('opens the sign-in at %s of a tool without a landing page', (path, signInPath) => {
    const location = proxyWithoutLanding(...prepareProxyParams(path)).headers.get('location');

    expect(location).toBe(`${ORIGIN}${signInPath}`);
  });

  it('lets a protected page with a session cookie through', () => {
    checkHasSessionCookie.mockReturnValue(true);

    expect(getRedirectPath('/dashboard')).toBeUndefined();
  });

  it('lets a server action without a session cookie through, so the form gets its answer', () => {
    expect(
      getRedirectPath('/transactions/new', { method: 'POST', headers: ACTION_HEADERS }),
    ).toBeUndefined();
  });

  it('redirects a POST that is not a server action and a GET that claims to be one', () => {
    expect(getRedirectPath('/transactions/new', { method: 'POST' })).toBe('/sign-in');
    expect(getRedirectPath('/transactions/new', { method: 'GET', headers: ACTION_HEADERS })).toBe(
      '/sign-in',
    );
  });
});
