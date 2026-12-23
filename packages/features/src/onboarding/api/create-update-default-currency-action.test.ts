import { afterEach, describe, expect, it, vi } from 'vitest';

import type { UserResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createUpdateDefaultCurrencyAction } from './create-update-default-currency-action';

const { revalidatePath } = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath }));

const updateMe = vi.fn<BackendApi['users']['updateMe']>();
const updateDefaultCurrency = createUpdateDefaultCurrencyAction(
  createFakeServerPorts({ backendApi: { users: { updateMe } } }),
);
const USER = { id: 'user-1' } as unknown as UserResponseDto;

describe('createUpdateDefaultCurrencyAction', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('rejects an out-of-list currency without calling the API', async () => {
    const actual = await updateDefaultCurrency('XXX');

    expect(actual).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(updateMe).not.toHaveBeenCalled();
  });

  it('persists the currency and revalidates the layout on success', async () => {
    updateMe.mockResolvedValue(USER);

    const actual = await updateDefaultCurrency('UAH');

    expect(updateMe).toHaveBeenCalledWith({ defaultCurrency: 'UAH' });
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
    expect(actual).toEqual({ status: 'success' });
  });

  it('passes an API error through as an error ActionState', async () => {
    updateMe.mockRejectedValue(
      new AppError({ code: ErrorCode.Unauthorized, message: 'Session expired' }),
    );

    const actual = await updateDefaultCurrency('UAH');

    expect(actual).toEqual({
      status: 'error',
      code: 'UNAUTHORIZED',
      message: 'Session expired',
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
