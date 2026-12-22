import { describe, expect, it, vi } from 'vitest';

import { createServerSession } from './create-server-session';

const clearCookies = async (nameList: string[]) => {
  const deleteCookie = vi.fn();

  await createServerSession({
    cookieStore: { getAll: () => nameList.map((name) => ({ name })), delete: deleteCookie },
  }).clearSessionCookies();

  return deleteCookie.mock.calls.flat();
};

describe('createServerSession', () => {
  it('deletes the plain auth cookies without Secure, so that it works over HTTP', async () => {
    await expect(
      clearCookies(['better-auth.session_token', 'better-auth.session_data.0']),
    ).resolves.toEqual([
      { name: 'better-auth.session_token', path: '/', secure: false },
      { name: 'better-auth.session_data.0', path: '/', secure: false },
    ]);
  });

  it.each(['__Secure-better-auth.session_token', '__Host-better-auth.session_token'])(
    'deletes %s with Secure and Path=/ and no Domain, which browsers require',
    async (name) => {
      await expect(clearCookies([name])).resolves.toEqual([{ name, path: '/', secure: true }]);
    },
  );

  it('keeps the cookies of others', async () => {
    await expect(
      clearCookies([
        'NEXT_LOCALE',
        'my-better-auth.session_token',
        '__Secure-other',
        '__Host-other',
        '__Other-better-auth.session_token',
      ]),
    ).resolves.toEqual([]);
  });
});
