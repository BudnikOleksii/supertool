import type { FC, ReactElement } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { FetchCategoryListResult } from '@supertool/entities/src/category/api/fetch-category-list';
import type { CreateRecurringTransactionAction } from '@supertool/features/src/recurring-transaction-form/api/create-create-recurring-transaction-action';
import { RecurringTransactionForm } from '@supertool/features/src/recurring-transaction-form/ui/RecurringTransactionForm';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@supertool/ui/src/card/Card';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { ReadFailureAlert } from './read-failure-alert/ReadFailureAlert';
import styles from './RecurringTransactionNewScreen.module.scss';

const EMPTY_CATEGORY_COUNT = 0;

interface Props {
  categoryListResult: FetchCategoryListResult;
  defaultCurrency: string | null;
  listQuery: Record<string, string>;
  createRecurringTransactionAction: CreateRecurringTransactionAction;
}

export const RecurringTransactionNewScreen: FC<Props> = ({
  categoryListResult,
  defaultCurrency,
  listQuery,
  createRecurringTransactionAction,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recurringTransactionsSurface}.new`);

  const renderContent = (): ReactElement => {
    if (categoryListResult.status === 'error') {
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
      <RecurringTransactionForm
        createAction={createRecurringTransactionAction}
        defaultCurrency={defaultCurrency}
        categoryList={categoryList}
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
