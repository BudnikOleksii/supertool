import type { ServerSession } from '@supertool/core/src/ports/server-session';

const AUTH_COOKIE_PREFIX = 'better-auth';
const SECURE_COOKIE_PREFIX_PATTERN = /^__(?:Secure|Host)-/u;

export interface SessionCookieDeletion {
  name: string;
  path: string;
  secure: boolean;
}

export interface SessionCookieStore {
  getAll: () => { name: string }[];
  delete: (cookie: SessionCookieDeletion) => unknown;
}

interface ServerSessionParams {
  cookieStore: SessionCookieStore;
}

const checkIsAuthCookie = (name: string): boolean =>
  name.replace(SECURE_COOKIE_PREFIX_PATTERN, '').startsWith(AUTH_COOKIE_PREFIX);

export const createServerSession = ({ cookieStore }: ServerSessionParams): ServerSession => ({
  clearSessionCookies: async () => {
    for (const { name } of cookieStore.getAll()) {
      if (checkIsAuthCookie(name)) {
        cookieStore.delete({ name, path: '/', secure: SECURE_COOKIE_PREFIX_PATTERN.test(name) });
      }
    }
  },
});
