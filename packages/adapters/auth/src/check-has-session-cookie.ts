import { getSessionCookie } from 'better-auth/cookies';

import type { ProxyPorts } from '@supertool/core/src/ports/registry';

export const checkHasSessionCookie: ProxyPorts['checkHasSessionCookie'] = (request) =>
  getSessionCookie(request) !== null;
