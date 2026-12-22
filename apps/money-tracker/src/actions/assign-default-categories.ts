'use server';

import { revalidatePath } from 'next/cache';

import { createServerPorts } from '@supertool/app-shell/src/composition/create-server-ports';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { DefaultCategoriesResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { AppErrorCode } from '@supertool/core/src/app-error/app-error';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

export type AssignDefaultCategoriesState =
  | { status: 'success'; result: DefaultCategoriesResponseDto }
  | { status: 'error'; code: AppErrorCode; message?: string };

export const assignDefaultCategories = async (): Promise<AssignDefaultCategoriesState> => {
  try {
    const { backendApi } = await createServerPorts();
    const result = await backendApi.categories.createDefaults();

    revalidatePath(ROUTES.categories);

    return { status: 'success', result };
  } catch (error) {
    return toActionState(error);
  }
};
