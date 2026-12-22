'use server';

import { revalidatePath } from 'next/cache';

import { createServerPorts } from '@supertool/app-shell/src/composition/create-server-ports';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

export const completeOnboarding = async (): Promise<ActionState> => {
  try {
    const { backendApi } = await createServerPorts();

    await backendApi.users.updateMe({ onboardingCompleted: true });
  } catch (error) {
    return toActionState(error);
  }

  revalidatePath(ROUTES.home, 'layout');

  return { status: 'success' };
};
