import 'server-only';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

export interface DeleteAccountInput {
  locale: string;
}

export const createDeleteAccountAction =
  ({ backendApi, session }: Pick<ServerPorts, 'backendApi' | 'session'>) =>
  async ({ locale }: DeleteAccountInput): Promise<ActionState> => {
    try {
      await backendApi.users.deleteMe();
      await session.clearSessionCookies();
    } catch (error) {
      return toActionState(error);
    }

    return redirect({ href: ROUTES.signIn, locale });
  };

export type DeleteAccountAction = ReturnType<typeof createDeleteAccountAction>;
