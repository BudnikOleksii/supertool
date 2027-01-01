'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { SAVED_SEARCH_PARAM } from '@supertool/config/src/routes/routes';
import { useRemoveSearchParam } from '@supertool/lib/src/search-param/use-remove-search-param';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';

export const RecipeSavedNotice: FC = () => {
  const translate = useTranslations(I18N_NAMESPACE.recipeView);

  useRemoveSearchParam(SAVED_SEARCH_PARAM);

  return (
    <Alert>
      <AlertDescription>{translate('saved')}</AlertDescription>
    </Alert>
  );
};
