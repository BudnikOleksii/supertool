import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { deleteAccount } from './delete-account';

const { createServerPorts } = vi.hoisted(() => ({
  createServerPorts: vi.fn<() => Promise<Pick<ServerPorts, 'backendApi' | 'session'>>>(),
}));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

vi.mock('../composition/create-server-ports', () => ({ createServerPorts }));

const UNAUTHORIZED = new AppError({ code: ErrorCode.Unauthorized, message: 'Session expired' });

const deleteMe = vi.fn<BackendApi['users']['deleteMe']>();

describe('deleteAccount', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('deletes the account with the ports of the request', async () => {
    deleteMe.mockRejectedValue(UNAUTHORIZED);
    createServerPorts.mockResolvedValue(
      createFakeServerPorts({ backendApi: { users: { deleteMe } } }),
    );

    expect(await deleteAccount({ locale: 'uk' })).toMatchObject({ code: 'UNAUTHORIZED' });
    expect(deleteMe).toHaveBeenCalledOnce();
  });
});
