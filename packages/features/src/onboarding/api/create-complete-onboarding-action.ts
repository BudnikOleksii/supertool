import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

export const createCompleteOnboardingAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async (): Promise<ActionState> => {
    try {
      await backendApi.users.updateMe({ onboardingCompleted: true });
    } catch (error) {
      return toActionState(error);
    }

    revalidatePath(ROUTES.home, 'layout');

    return { status: 'success' };
  };

export type CompleteOnboardingAction = ReturnType<typeof createCompleteOnboardingAction>;
