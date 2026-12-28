import type { FC, ReactElement } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { RecurringTransactionStatus } from '@supertool/core/src/api-contract/types.gen';
import type { FetchCategoryListResult } from '@supertool/entities/src/category/api/fetch-category-list';
import type { UpdateRecurringTransactionAction } from '@supertool/features/src/recurring-transaction-form/api/create-update-recurring-transaction-action';
import type { FetchRecurringTransactionResult } from '@supertool/features/src/recurring-transaction-form/api/fetch-recurring-transaction';
import { RecurringTransactionForm } from '@supertool/features/src/recurring-transaction-form/ui/RecurringTransactionForm';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@supertool/ui/src/card/Card';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { ReadFailureAlert } from './read-failure-alert/ReadFailureAlert';
import styles from './RecurringTransactionEditScreen.module.scss';

interface Props {
  categoryListResult: FetchCategoryListResult;
  recurringTransactionResult: FetchRecurringTransactionResult;
  status: RecurringTransactionStatus | undefined;
  listQuery: Record<string, string>;
  updateRecurringTransactionAction: UpdateRecurringTransactionAction;
}

export const RecurringTransactionEditScreen: FC<Props> = ({
  categoryListResult,
  recurringTransactionResult,
  status,
  listQuery,
  updateRecurringTransactionAction,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recurringTransactionsSurface}.edit`);

  const renderContent = (): ReactElement => {
    if (recurringTransactionResult.status === 'notFound') {
      return (
        <div className={styles.notFound}>
          <Typography variant="body-m">{translate('notFound')}</Typography>
          <Button
            component={Link}
            href={{ pathname: ROUTES.transactionsRecurring, query: listQuery }}
          >
            {translate('backToList')}
          </Button>
        </div>
      );
    }

    if (categoryListResult.status === 'error' || recurringTransactionResult.status === 'error') {
      return <ReadFailureAlert />;
    }

    return (
      <RecurringTransactionForm
        updateAction={updateRecurringTransactionAction}
        recurringTransaction={recurringTransactionResult.recurringTransaction}
        status={status}
        categoryList={categoryListResult.categoryList}
        listQuery={listQuery}
      />
    );
  };

  return (
    <div className={styles.container}>
      <Card className={styles.card}>
        <CardHeader>
          <CardTitle tag="h1">{translate('title')}</CardTitle>
        </CardHeader>
        <CardContent>{renderContent()}</CardContent>
      </Card>
    </div>
  );
};
