import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';

export const revalidateDiary = (): void => {
  revalidatePath(ROUTES.diary);
  revalidatePath(ROUTES.week);
};
