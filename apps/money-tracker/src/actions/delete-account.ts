'use server';

import { getLocale } from 'next-intl/server';
import { cookies } from 'next/headers';

import { createServerPorts } from '@supertool/app-shell/src/composition/create-server-ports';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';
import { createServerApiClient } from '@supertool/next-shared/src/client/create-server-api-client';
import { UsersApiService } from '@supertool/shared/generated/sdk.gen';

export const deleteAccount = async (): Promise<ActionState> => {
  const { session } = await createServerPorts();
  const cookieStore = await cookies();
  const cookieHeader = cookieStore.toString();

  const { error } = await UsersApiService.usersDeleteMe({
    client: createServerApiClient({ cookieHeader }),
  });

  if (error) {
    return { status: 'error', code: error.code ?? UNKNOWN_ERROR_CODE, message: error.message };
  }

  await session.clearSessionCookies();

  const locale = await getLocale();

  return redirect({ href: ROUTES.signIn, locale });
};
