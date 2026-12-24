import type { FC } from 'react';

import { getTranslations, setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { updateTransaction } from '@supertool/app-shell/src/server-actions/transaction-form';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';
import { parseTransactionViewParams } from '@supertool/entities/src/transaction/model/parse-transaction-view-params';
import { fetchTransaction } from '@supertool/features/src/transaction-form/api/fetch-transaction';
import { parseListQuery } from '@supertool/features/src/transaction-form/model/parse-list-query';
import { TransactionForm } from '@supertool/features/src/transaction-form/ui/TransactionForm';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@supertool/ui/src/card/Card';

import { ReadFailureAlert } from '../../../../../components/read-failure-alert/ReadFailureAlert';
import { resolveOnboardedProfile } from '../../../../../utils/resolve-onboarded-profile';
import styles from './page.module.scss';

interface Props {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const EditTransactionPage: FC<Props> = async (props) => {
  const [{ locale, id }, searchParams] = await Promise.all([props.params, props.searchParams]);

  setRequestLocale(locale);

  const profile = await resolveOnboardedProfile(locale);

  const { backendApi } = await getServerPorts();
  const [translate, categoryListResult, transactionResult] = await Promise.all([
    getTranslations(I18N_NAMESPACE.transactionForm),
    fetchCategoryList(backendApi.categories, locale),
    fetchTransaction(backendApi.transactions, id, locale),
  ]);

  if (transactionResult.status === 'notFound') {
    return redirect({
      href: { pathname: ROUTES.transactions, query: parseListQuery(searchParams) },
      locale,
    });
  }

  return (
    <div className={styles.container}>
      <Card className={styles.card}>
        <CardHeader>
          <CardTitle>{translate('editTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          {categoryListResult.status === 'error' || transactionResult.status === 'error' ? (
            <ReadFailureAlert message={translate('errors.UNKNOWN')} />
          ) : (
            <TransactionForm
              updateAction={updateTransaction}
              categoryList={categoryListResult.categoryList}
              defaultCurrency={profile.defaultCurrency ?? null}
              view={parseTransactionViewParams(searchParams)}
              listQuery={parseListQuery(searchParams)}
              transaction={transactionResult.transaction}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default EditTransactionPage;
