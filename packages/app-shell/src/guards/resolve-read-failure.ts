import { getLocale } from 'next-intl/server';

import type { ReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';
import { toReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';

export const resolveReadFailure = async (error: unknown): Promise<ReadFailure> =>
  toReadFailure(error, await getLocale());
