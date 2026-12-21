import type { ReactNode } from 'react';

import { getTranslations } from 'next-intl/server';
import { cache } from 'react';

export const fetchExportPreview = cache(async () => getTranslations());
export type Preview = ReactNode;
