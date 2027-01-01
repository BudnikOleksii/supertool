'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { SAVED_SEARCH_PARAM } from '@supertool/config/src/routes/routes';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';

export const RecipeSavedNotice: FC = () => {
  const translate = useTranslations(I18N_NAMESPACE.recipeView);

  useEffect(() => {
    const address = new URL(globalThis.location.href);
    address.searchParams.delete(SAVED_SEARCH_PARAM);
    globalThis.history.replaceState(null, '', address);
  }, []);

  return (
    <Alert>
      <AlertDescription>{translate('saved')}</AlertDescription>
    </Alert>
  );
};
