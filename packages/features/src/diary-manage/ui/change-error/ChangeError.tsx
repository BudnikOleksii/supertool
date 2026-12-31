import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';

interface Props {
  code: string | null;
}

export const ChangeError: FC<Props> = ({ code }) => {
  const translateError = useTranslations(`${I18N_NAMESPACE.diaryManage}.errors`);

  if (code === null) {
    return null;
  }

  return (
    <Alert variant="destructive">
      <AlertDescription>
        <ActionErrorMessage code={code} translateError={translateError} />
      </AlertDescription>
    </Alert>
  );
};
