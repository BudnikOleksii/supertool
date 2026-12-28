import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';

interface Props {
  code: string | null;
  className?: string | undefined;
}

export const ActionErrorAlert: FC<Props> = ({ code, className }) => {
  const translateError = useTranslations(`${I18N_NAMESPACE.recurringTransactionManage}.errors`);

  if (code === null) {
    return null;
  }

  return (
    <Alert variant="destructive" className={className}>
      <AlertDescription>
        <ActionErrorMessage code={code} translateError={translateError} />
      </AlertDescription>
    </Alert>
  );
};
