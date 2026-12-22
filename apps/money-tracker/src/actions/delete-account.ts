'use server';

import { getLocale } from 'next-intl/server';

import { createServerPorts } from '@supertool/app-shell/src/composition/create-server-ports';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

export const deleteAccount = async (): Promise<ActionState> => {
  try {
    const { backendApi, session } = await createServerPorts();

    await backendApi.users.deleteMe();
    await session.clearSessionCookies();
  } catch (error) {
    return toActionState(error);
  }

  const locale = await getLocale();

  return redirect({ href: ROUTES.signIn, locale });
};
