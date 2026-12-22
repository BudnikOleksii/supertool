import { describe, expect, it } from 'vitest';

import { createFakeClientPorts } from './create-fake-client-ports';

const CREDENTIALS = { email: 'ada@example.com', password: 'supersecret123' };

describe('createFakeClientPorts', () => {
  it('accepts every auth request by default', async () => {
    expect(await createFakeClientPorts().auth.signIn(CREDENTIALS)).toEqual({ ok: true });
  });

  it('replaces one method of the auth gateway', async () => {
    const { auth } = createFakeClientPorts({
      auth: { signIn: async () => ({ ok: false, code: 'UNKNOWN' }) },
    });

    expect(await auth.signIn(CREDENTIALS)).toEqual({ ok: false, code: 'UNKNOWN' });
    expect(await auth.changePassword({ currentPassword: 'a', newPassword: 'b' })).toEqual({
      ok: true,
    });
  });
});
