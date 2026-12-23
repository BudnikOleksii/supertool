import { afterEach, describe, expect, it, vi } from 'vitest';

import type { UserResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createUpdateProfileAction } from './create-update-profile-action';

const { revalidatePath } = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('server-only', () => ({}));

const updateMe = vi.fn<BackendApi['users']['updateMe']>();
const PORTS = createFakeServerPorts({ backendApi: { users: { updateMe } } });
const updateProfile = createUpdateProfileAction(PORTS);
const USER = { id: 'user-1' } as unknown as UserResponseDto;

const VALID_VALUES = {
  firstName: 'Ann',
  lastName: 'Smith',
  locale: 'en' as const,
  defaultCurrency: 'UAH' as const,
};

describe('createUpdateProfileAction', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('returns a validation error without calling the API when input is invalid', async () => {
    const actual = await updateProfile({ ...VALID_VALUES, firstName: '' });

    expect(actual).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(updateMe).not.toHaveBeenCalled();
  });

  it('sends first and last name to the API and revalidates on success', async () => {
    updateMe.mockResolvedValue(USER);

    const actual = await updateProfile(VALID_VALUES);

    expect(actual).toEqual({ status: 'success' });
    expect(updateMe).toHaveBeenCalledWith({
      firstName: 'Ann',
      lastName: 'Smith',
      locale: 'en',
      defaultCurrency: 'UAH',
    });
    expect(revalidatePath).toHaveBeenCalledWith('/settings');
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
  });

  it('omits the last name from the request body when it is not provided', async () => {
    updateMe.mockResolvedValue(USER);

    await updateProfile({ firstName: 'Ann', locale: 'en' });

    expect(updateMe).toHaveBeenCalledWith({ firstName: 'Ann', locale: 'en' });
  });

  it('sends no names for a user who has none', async () => {
    updateMe.mockResolvedValue(USER);

    const actual = await updateProfile({ locale: 'uk' });

    expect(actual).toEqual({ status: 'success' });
    expect(updateMe).toHaveBeenCalledExactlyOnceWith({ locale: 'uk' });
  });

  it('maps an API error to an error ActionState and does not revalidate', async () => {
    updateMe.mockRejectedValue(
      new AppError({ code: ErrorCode.Unauthorized, message: 'Session expired' }),
    );

    const actual = await updateProfile(VALID_VALUES);

    expect(actual).toEqual({ status: 'error', code: 'UNAUTHORIZED', message: 'Session expired' });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
