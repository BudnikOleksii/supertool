import { checkHasSessionCookie } from '@supertool/adapter-auth/src/check-has-session-cookie';
import type { ProxyPorts } from '@supertool/core/src/ports/registry';

export const createProxyPorts = (): ProxyPorts => ({ checkHasSessionCookie });
