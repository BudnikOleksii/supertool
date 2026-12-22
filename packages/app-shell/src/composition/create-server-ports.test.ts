import { afterEach, describe, expect, it, vi } from 'vitest';

import { createServerPorts } from './create-server-ports';

const { cookieStore } = vi.hoisted(() => ({
  cookieStore: {
    getAll: vi.fn(() => [{ name: '__Secure-better-auth.session_token' }, { name: 'NEXT_LOCALE' }]),
    delete: vi.fn(),
  },
}));

vi.mock('server-only', () => ({}));

vi.mock('next/headers', () => ({ cookies: () => Promise.resolve(cookieStore) }));

describe('createServerPorts', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('builds the env port from the environment', async () => {
    vi.stubEnv('API_URL', 'http://api.internal:4000');

    const { env } = await createServerPorts();

    expect(env).toEqual({ apiUrl: 'http://api.internal:4000' });
  });

  it('builds an error reporter that writes to the console', async () => {
    vi.stubEnv('API_URL', 'http://api.internal:4000');
    const consoleError = vi.spyOn(globalThis.console, 'error').mockReturnValue(undefined);
    const error = new Error('request failed');

    const { errorReporter } = await createServerPorts();
    errorReporter.report(error);

    expect(consoleError.mock.calls).toEqual([[error]]);
    consoleError.mockRestore();
  });

  it('builds a session that clears the auth cookies of the incoming request', async () => {
    vi.stubEnv('API_URL', 'http://api.internal:4000');

    const { session } = await createServerPorts();
    await session.clearSessionCookies();

    expect(cookieStore.delete).toHaveBeenCalledExactlyOnceWith({
      name: '__Secure-better-auth.session_token',
      path: '/',
      secure: true,
    });
  });

  it('builds a new container on every call', async () => {
    vi.stubEnv('API_URL', 'http://api.internal:4000');

    expect(await createServerPorts()).not.toBe(await createServerPorts());
  });

  it('lets the error of a broken environment through', async () => {
    vi.stubEnv('API_URL', undefined);

    await expect(createServerPorts()).rejects.toThrow('API_URL');
  });
});
