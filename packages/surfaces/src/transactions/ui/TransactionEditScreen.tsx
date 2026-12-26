import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { FetchCategoryListResult } from '@supertool/entities/src/category/api/fetch-category-list';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import type { UpdateTransactionAction } from '@supertool/features/src/transaction-form/api/create-update-transaction-action';
import type { FetchTransactionResult } from '@supertool/features/src/transaction-form/api/fetch-transaction';
import { TransactionForm } from '@supertool/features/src/transaction-form/ui/TransactionForm';
import { Card, CardContent, CardHeader, CardTitle } from '@supertool/ui/src/card/Card';

import { ReadFailureAlert } from './read-failure-alert/ReadFailureAlert';
import styles from './TransactionEditScreen.module.scss';

interface Props {
  categoryListResult: FetchCategoryListResult;
  transactionResult: Exclude<FetchTransactionResult, { status: 'notFound' }>;
  defaultCurrency: string | null;
  view: TransactionViewParams;
  listQuery: Record<string, string>;
  updateTransactionAction: UpdateTransactionAction;
}

export const TransactionEditScreen: FC<Props> = ({
  categoryListResult,
  transactionResult,
  defaultCurrency,
  view,
  listQuery,
  updateTransactionAction,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.transactionsSurface}.edit`);

  return (
    <div className={styles.container}>
      <Card className={styles.card}>
        <CardHeader>
          <CardTitle tag="h1">{translate('title')}</CardTitle>
        </CardHeader>
        <CardContent>
          {categoryListResult.status === 'error' || transactionResult.status === 'error' ? (
            <ReadFailureAlert />
          ) : (
            <TransactionForm
              updateAction={updateTransactionAction}
              categoryList={categoryListResult.categoryList}
              defaultCurrency={defaultCurrency}
              view={view}
              listQuery={listQuery}
              transaction={transactionResult.transaction}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
};
