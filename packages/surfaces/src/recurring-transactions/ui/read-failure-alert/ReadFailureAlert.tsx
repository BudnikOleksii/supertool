import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';

export const ReadFailureAlert: FC = () => {
  const translate = useTranslations(`${I18N_NAMESPACE.recurringTransactionsSurface}.errors`);

  return (
    <Alert variant="destructive">
      <AlertDescription>{translate('UNKNOWN')}</AlertDescription>
    </Alert>
  );
};
