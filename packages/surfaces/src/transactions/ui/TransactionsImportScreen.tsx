import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { ExecuteTransactionImportAction } from '@supertool/features/src/transactions-import/api/create-execute-transaction-import-action';
import type { PreviewTransactionImportAction } from '@supertool/features/src/transactions-import/api/create-preview-transaction-import-action';
import { TransactionsImport } from '@supertool/features/src/transactions-import/ui/TransactionsImport';
import { Card, CardContent, CardHeader, CardTitle } from '@supertool/ui/src/card/Card';

import styles from './TransactionsImportScreen.module.scss';

interface Props {
  previewTransactionImportAction: PreviewTransactionImportAction;
  executeTransactionImportAction: ExecuteTransactionImportAction;
}

export const TransactionsImportScreen: FC<Props> = ({
  previewTransactionImportAction,
  executeTransactionImportAction,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.transactionsSurface}.import`);

  return (
    <div className={styles.container}>
      <Card className={styles.card}>
        <CardHeader>
          <CardTitle tag="h1">{translate('title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <TransactionsImport
            previewAction={previewTransactionImportAction}
            executeAction={executeTransactionImportAction}
          />
        </CardContent>
      </Card>
    </div>
  );
};
