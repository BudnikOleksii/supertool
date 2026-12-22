import { describe, expect, it, vi } from 'vitest';

import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { fetchSignedInLocale } from './session';

const { createServerPorts } = vi.hoisted(() => ({
  createServerPorts: vi.fn<() => Promise<Pick<ServerPorts, 'backendApi'>>>(),
}));

vi.mock('server-only', () => ({}));

vi.mock('../composition/create-server-ports', () => ({ createServerPorts }));

describe('fetchSignedInLocale', () => {
  it('reads the locale of the profile with the ports of the request', async () => {
    const me = vi.fn().mockResolvedValue({ id: 'user-1', locale: 'uk' });
    createServerPorts.mockResolvedValue(createFakeServerPorts({ backendApi: { users: { me } } }));

    expect(await fetchSignedInLocale()).toBe('uk');
    expect(me).toHaveBeenCalledOnce();
  });
});
