import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { UsersApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { loadRootLayout } from './load-root-layout';
import {
  FAILED_REQUEST_ERROR,
  PROFILE,
  REDIRECT_SIGNAL,
  SIGNED_OUT_ERROR,
} from './test-support/page-loader-fixtures';

const { getServerPorts, redirect } = vi.hoisted(() => ({
  getServerPorts: vi.fn<() => Promise<ServerPorts>>(),
  redirect: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

vi.mock('../composition/get-server-ports', () => ({ getServerPorts }));

const me = vi.fn<UsersApi['me']>();
const PORTS = createFakeServerPorts({
  backendApi: { users: { me } },
});

beforeEach(() => {
  getServerPorts.mockResolvedValue(PORTS);
  redirect.mockImplementation(() => {
    throw REDIRECT_SIGNAL;
  });
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('loadRootLayout', () => {
  it('gives the frame the profile of the user', async () => {
    me.mockResolvedValue(PROFILE);

    expect(await loadRootLayout()).toEqual({ profile: PROFILE });
  });

  it.each([
    ['nobody is signed in', SIGNED_OUT_ERROR],
    ['the profile cannot be read', FAILED_REQUEST_ERROR],
  ])('has no profile and stays on the page when %s', async (_name, error) => {
    me.mockRejectedValue(error);

    expect(await loadRootLayout()).toEqual({ profile: null });
    expect(redirect).not.toHaveBeenCalled();
  });
});
