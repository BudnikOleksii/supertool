import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createServerPorts } from './create-server-ports';

const { cookies, cookieStore } = vi.hoisted(() => ({
  cookies: vi.fn(),
  cookieStore: {
    getAll: vi.fn(() => [{ name: '__Secure-better-auth.session_token' }, { name: 'NEXT_LOCALE' }]),
    delete: vi.fn(),
    toString: vi.fn(() => 'better-auth.session_token=abc'),
  },
}));

vi.mock('server-only', () => ({}));

vi.mock('next/headers', () => ({ cookies }));

describe('createServerPorts', () => {
  beforeEach(() => {
    cookies.mockReset().mockResolvedValue(cookieStore);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('builds the env port from the environment', async () => {
    vi.stubEnv('API_URL', 'http://api.internal:4000');

    const { env } = await createServerPorts();

    expect(env).toMatchObject({ apiUrl: 'http://api.internal:4000' });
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

  it('builds a backend api that calls API_URL with the cookies of the incoming request', async () => {
    vi.stubEnv('API_URL', 'http://api.internal:4000');
    const requestList: Request[] = [];
    vi.stubGlobal('fetch', async (...params: Parameters<typeof fetch>) => {
      requestList.push(new Request(...params));

      return Response.json([]);
    });

    const { backendApi } = await createServerPorts();
    await backendApi.categories.findAll();

    expect(requestList.map(({ url, headers }) => [url, headers.get('cookie')])).toEqual([
      ['http://api.internal:4000/api/v1/transaction-categories', 'better-auth.session_token=abc'],
    ]);
  });

  it('reads the cookies once', async () => {
    vi.stubEnv('API_URL', 'http://api.internal:4000');

    await createServerPorts();

    expect(cookies).toHaveBeenCalledOnce();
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

  it('asks for the cookies before the environment, so a prerender without API_URL bails out', async () => {
    vi.stubEnv('API_URL', undefined);
    const dynamicRenderError = new Error('Dynamic server usage');
    cookies.mockRejectedValue(dynamicRenderError);

    await expect(createServerPorts()).rejects.toBe(dynamicRenderError);
  });

  it('lets the error of a broken environment through', async () => {
    vi.stubEnv('API_URL', undefined);

    await expect(createServerPorts()).rejects.toThrow('API_URL');
  });
});
