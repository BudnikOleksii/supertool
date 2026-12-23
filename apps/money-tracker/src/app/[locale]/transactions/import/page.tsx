import type { FC } from 'react';

import { getTranslations, setRequestLocale } from 'next-intl/server';

import {
  executeTransactionImport,
  previewTransactionImport,
} from '@supertool/app-shell/src/server-actions/transactions-import';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { TransactionsImport } from '@supertool/features/src/transactions-import/ui/TransactionsImport';
import { Card, CardContent, CardHeader, CardTitle } from '@supertool/ui/src/card/Card';

import { resolveOnboardedProfile } from '../../../../utils/resolve-onboarded-profile';
import styles from './page.module.scss';

interface Props {
  params: Promise<{ locale: string }>;
}

const ImportTransactionsPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  await resolveOnboardedProfile(locale);

  const translate = await getTranslations(I18N_NAMESPACE.transactionsImportPage);

  return (
    <div className={styles.container}>
      <Card className={styles.card}>
        <CardHeader>
          <CardTitle>{translate('title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <TransactionsImport
            previewAction={previewTransactionImport}
            executeAction={executeTransactionImport}
          />
        </CardContent>
      </Card>
    </div>
  );
};

export default ImportTransactionsPage;
