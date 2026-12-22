import type { AuthGateway } from '@supertool/core/src/ports/auth-gateway';

export const createFakeAuthGateway = (overrides: Partial<AuthGateway> = {}): AuthGateway => ({
  signIn: async () => ({ ok: true }),
  signUp: async () => ({ ok: true }),
  changePassword: async () => ({ ok: true }),
  signOut: async () => undefined,
  ...overrides,
});
