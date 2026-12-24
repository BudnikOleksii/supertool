import { afterEach, describe, expect, it, vi } from 'vitest';

import type { UserResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createCompleteOnboardingAction } from './create-complete-onboarding-action';

const { revalidatePath } = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath }));

const updateMe = vi.fn<BackendApi['users']['updateMe']>();
const completeOnboarding = createCompleteOnboardingAction(
  createFakeServerPorts({ backendApi: { users: { updateMe } } }),
);
const USER = { id: 'user-1' } as unknown as UserResponseDto;

describe('createCompleteOnboardingAction', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('marks onboarding complete and revalidates the layout on success', async () => {
    updateMe.mockResolvedValue(USER);

    const actual = await completeOnboarding();

    expect(updateMe).toHaveBeenCalledWith({ onboardingCompleted: true });
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
    expect(actual).toEqual({ status: 'success' });
  });

  it('passes an API error through as an error ActionState', async () => {
    updateMe.mockRejectedValue(
      new AppError({ code: ErrorCode.Unauthorized, message: 'Session expired' }),
    );

    const actual = await completeOnboarding();

    expect(actual).toEqual({
      status: 'error',
      code: 'UNAUTHORIZED',
      message: 'Session expired',
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
