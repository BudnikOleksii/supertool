'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Alert, AlertDescription, AlertTitle } from '@supertool/ui/src/alert/Alert';

interface Props {
  hasNewPreview: boolean;
}

export const OutdatedPreviewAlert: FC<Props> = ({ hasNewPreview }) => {
  const translate = useTranslations(I18N_NAMESPACE.transactionsImport);

  return (
    <Alert>
      <AlertTitle tag="p">{translate('outdatedPreviewTitle')}</AlertTitle>
      {hasNewPreview && (
        <AlertDescription>{translate('outdatedPreviewDescription')}</AlertDescription>
      )}
    </Alert>
  );
};
