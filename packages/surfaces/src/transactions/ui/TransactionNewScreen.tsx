import type { FC, ReactElement } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { FetchCategoryListResult } from '@supertool/entities/src/category/api/fetch-category-list';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import type { CreateTransactionAction } from '@supertool/features/src/transaction-form/api/create-create-transaction-action';
import type { OpenSavedTransactionAction } from '@supertool/features/src/transaction-form/api/create-open-saved-transaction-action';
import type { FetchTransactionResult } from '@supertool/features/src/transaction-form/api/fetch-transaction';
import { TransactionForm } from '@supertool/features/src/transaction-form/ui/TransactionForm';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@supertool/ui/src/card/Card';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { ReadFailureAlert } from './read-failure-alert/ReadFailureAlert';
import { LastReadableContent } from './transaction-new-screen/LastReadableContent';
import styles from './TransactionNewScreen.module.scss';

interface Props {
  categoryListResult: FetchCategoryListResult;
  copyFromResult: FetchTransactionResult | null;
  defaultCurrency: string | null;
  view: TransactionViewParams;
  listQuery: Record<string, string>;
  createTransactionAction: CreateTransactionAction;
  openSavedTransactionAction: OpenSavedTransactionAction;
}

const EMPTY_CATEGORY_COUNT = 0;

export const TransactionNewScreen: FC<Props> = ({
  categoryListResult,
  copyFromResult,
  defaultCurrency,
  view,
  listQuery,
  createTransactionAction,
  openSavedTransactionAction,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.transactionsSurface}.new`);

  const hasReadFailure =
    categoryListResult.status === 'error' || copyFromResult?.status === 'error';

  const renderContent = (): ReactElement => {
    if (hasReadFailure) {
      return <ReadFailureAlert />;
    }

    const { categoryList } = categoryListResult;

    if (categoryList.length === EMPTY_CATEGORY_COUNT) {
      return (
        <div className={styles.emptyState}>
          <Typography variant="body-m">{translate('emptyCategoriesNote')}</Typography>
          <Button component={Link} href={ROUTES.categoriesNew}>
            {translate('emptyCategoriesLink')}
          </Button>
        </div>
      );
    }

    return (
      <TransactionForm
        createAction={createTransactionAction}
        openSavedAction={openSavedTransactionAction}
        categoryList={categoryList}
        defaultCurrency={defaultCurrency}
        view={view}
        listQuery={listQuery}
        copyFrom={copyFromResult?.status === 'success' ? copyFromResult.transaction : undefined}
      />
    );
  };

  return (
    <div className={styles.container}>
      <Card className={styles.card}>
        <CardHeader>
          <CardTitle tag="h1">{translate('title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <LastReadableContent hasReadFailure={hasReadFailure}>
            {renderContent()}
          </LastReadableContent>
        </CardContent>
      </Card>
    </div>
  );
};
