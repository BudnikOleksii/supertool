import type { FC } from 'react';

import { getTranslations, setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';
import { fetchTransaction } from '@supertool/features/src/transaction-form/api/fetch-transaction';
import { TransactionForm } from '@supertool/features/src/transaction-form/ui/TransactionForm';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@supertool/ui/src/card/Card';

import { ReadFailureAlert } from '../../../../../components/read-failure-alert/ReadFailureAlert';
import { resolveOnboardedProfile } from '../../../../../utils/resolve-onboarded-profile';
import styles from './page.module.scss';

interface Props {
  params: Promise<{ locale: string; id: string }>;
}

const EditTransactionPage: FC<Props> = async (props) => {
  const { locale, id } = await props.params;

  setRequestLocale(locale);

  const profile = await resolveOnboardedProfile(locale);

  const { backendApi } = await getServerPorts();
  const [translate, categoryListResult, transactionResult] = await Promise.all([
    getTranslations(I18N_NAMESPACE.transactionForm),
    fetchCategoryList(backendApi.categories, locale),
    fetchTransaction(id),
  ]);

  if (transactionResult.status === 'notFound') {
    return redirect({ href: ROUTES.transactions, locale });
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
              categoryList={categoryListResult.categoryList}
              defaultCurrency={profile.defaultCurrency ?? null}
              transaction={transactionResult.transaction}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default EditTransactionPage;
