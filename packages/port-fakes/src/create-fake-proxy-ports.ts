import type { ProxyPorts } from '@supertool/core/src/ports/registry';

export const createFakeProxyPorts = (overrides: Partial<ProxyPorts> = {}): ProxyPorts => ({
  checkHasSessionCookie: () => true,
  ...overrides,
});
