import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { updateLocale, updateProfile } from './profile';

const { createServerPorts } = vi.hoisted(() => ({
  createServerPorts: vi.fn<() => Promise<Pick<ServerPorts, 'backendApi'>>>(),
}));

vi.mock('server-only', () => ({}));

vi.mock('../composition/create-server-ports', () => ({ createServerPorts }));

const UNAUTHORIZED = new AppError({ code: ErrorCode.Unauthorized, message: 'Session expired' });

const updateMe = vi.fn<BackendApi['users']['updateMe']>();

describe('the actions of the profile', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('save the profile and the locale with the ports of the request', async () => {
    updateMe.mockRejectedValue(UNAUTHORIZED);
    createServerPorts.mockResolvedValue(
      createFakeServerPorts({ backendApi: { users: { updateMe } } }),
    );

    expect(await updateProfile({ firstName: 'Ann', locale: 'en' })).toMatchObject({
      code: 'UNAUTHORIZED',
    });
    expect(await updateLocale('uk')).toMatchObject({ code: 'UNAUTHORIZED' });
    expect(updateMe.mock.calls).toEqual([[{ firstName: 'Ann', locale: 'en' }], [{ locale: 'uk' }]]);
  });
});
