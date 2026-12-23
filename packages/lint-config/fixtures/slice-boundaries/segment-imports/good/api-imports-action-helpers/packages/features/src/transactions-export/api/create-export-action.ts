import 'server-only';
import { getLocale } from 'next-intl/server';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

export const createExportAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async (id: string) => {
    try {
      await backendApi.transactions.remove(id);
    } catch (error) {
      return toActionState(error);
    }

    revalidatePath(ROUTES.transactions);

    return redirect({ href: ROUTES.transactions, locale: await getLocale() });
  };
