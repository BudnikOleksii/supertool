import type { FC, ReactElement } from 'react';

import { getTranslations, setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { createTransaction } from '@supertool/app-shell/src/server-actions/transaction-form';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { COPY_FROM_SEARCH_PARAM, ROUTES } from '@supertool/config/src/routes/routes';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';
import { parseTransactionViewParams } from '@supertool/entities/src/transaction/model/parse-transaction-view-params';
import { fetchTransaction } from '@supertool/features/src/transaction-form/api/fetch-transaction';
import { parseListQuery } from '@supertool/features/src/transaction-form/model/parse-list-query';
import { TransactionForm } from '@supertool/features/src/transaction-form/ui/TransactionForm';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@supertool/ui/src/card/Card';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { ReadFailureAlert } from '../../../../components/read-failure-alert/ReadFailureAlert';
import { resolveOnboardedProfile } from '../../../../utils/resolve-onboarded-profile';
import styles from './page.module.scss';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const EMPTY_CATEGORY_COUNT = 0;

const NewTransactionPage: FC<Props> = async (props) => {
  const [{ locale }, searchParams] = await Promise.all([props.params, props.searchParams]);

  setRequestLocale(locale);

  const profile = await resolveOnboardedProfile(locale);

  const copyFromValue = searchParams[COPY_FROM_SEARCH_PARAM];
  const copyFromId =
    typeof copyFromValue === 'string' && copyFromValue.trim() !== '' ? copyFromValue : null;
  const { backendApi } = await getServerPorts();
  const [translate, categoryListResult, copyFromResult] = await Promise.all([
    getTranslations(I18N_NAMESPACE.transactionForm),
    fetchCategoryList(backendApi.categories, locale),
    copyFromId === null
      ? Promise.resolve(null)
      : fetchTransaction(backendApi.transactions, copyFromId, locale),
  ]);

  const renderContent = (): ReactElement => {
    if (categoryListResult.status === 'error' || copyFromResult?.status === 'error') {
      return <ReadFailureAlert message={translate('errors.UNKNOWN')} />;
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
        createAction={createTransaction}
        categoryList={categoryList}
        defaultCurrency={profile.defaultCurrency ?? null}
        view={parseTransactionViewParams(searchParams)}
        listQuery={parseListQuery(searchParams)}
        copyFrom={copyFromResult?.status === 'success' ? copyFromResult.transaction : undefined}
      />
    );
  };

  return (
    <div className={styles.container}>
      <Card className={styles.card}>
        <CardHeader>
          <CardTitle>{translate('title')}</CardTitle>
        </CardHeader>
        <CardContent>{renderContent()}</CardContent>
      </Card>
    </div>
  );
};

export default NewTransactionPage;
