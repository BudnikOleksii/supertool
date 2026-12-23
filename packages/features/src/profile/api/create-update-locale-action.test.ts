import { afterEach, describe, expect, it, vi } from 'vitest';

import type { UserResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createUpdateLocaleAction } from './create-update-locale-action';

const { revalidatePath } = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('server-only', () => ({}));

const updateMe = vi.fn<BackendApi['users']['updateMe']>();
const PORTS = createFakeServerPorts({ backendApi: { users: { updateMe } } });
const updateLocale = createUpdateLocaleAction(PORTS);
const USER = { id: 'user-1' } as unknown as UserResponseDto;

describe('createUpdateLocaleAction', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('returns a validation error without calling the API for an unsupported locale', async () => {
    const actual = await updateLocale('fr');

    expect(actual).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(updateMe).not.toHaveBeenCalled();
  });

  it('sends only the locale and revalidates the layout on success', async () => {
    updateMe.mockResolvedValue(USER);

    const actual = await updateLocale('uk');

    expect(actual).toEqual({ status: 'success' });
    expect(updateMe).toHaveBeenCalledWith({ locale: 'uk' });
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
  });

  it('maps an API error to an error ActionState and does not revalidate', async () => {
    updateMe.mockRejectedValue(
      new AppError({ code: ErrorCode.Unauthorized, message: 'Session expired' }),
    );

    const actual = await updateLocale('uk');

    expect(actual).toEqual({ status: 'error', code: 'UNAUTHORIZED', message: 'Session expired' });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
