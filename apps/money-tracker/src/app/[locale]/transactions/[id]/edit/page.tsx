import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { requireOnboardedProfile } from '@supertool/app-shell/src/guards/require-onboarded-profile';
import { updateTransaction } from '@supertool/app-shell/src/server-actions/transaction-form';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';
import { parseTransactionViewParams } from '@supertool/entities/src/transaction/model/parse-transaction-view-params';
import { fetchTransaction } from '@supertool/features/src/transaction-form/api/fetch-transaction';
import { parseListQuery } from '@supertool/features/src/transaction-form/model/parse-list-query';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';
import { TransactionEditScreen } from '@supertool/surfaces/src/transactions/ui/TransactionEditScreen';

interface Props {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = preparePageMetadata(
  `${I18N_NAMESPACE.transactionsSurface}.edit.title`,
);

const EditTransactionPage: FC<Props> = async (props) => {
  const [{ locale, id }, searchParams] = await Promise.all([props.params, props.searchParams]);

  setRequestLocale(locale);

  const { backendApi } = await getServerPorts();
  const profile = await requireOnboardedProfile({ backendApi, locale });

  const [categoryListResult, transactionResult] = await Promise.all([
    fetchCategoryList(backendApi.categories, locale),
    fetchTransaction(backendApi.transactions, id, locale),
  ]);
  const listQuery = parseListQuery(searchParams);

  if (transactionResult.status === 'notFound') {
    return redirect({ href: { pathname: ROUTES.transactions, query: listQuery }, locale });
  }

  return (
    <TransactionEditScreen
      categoryListResult={categoryListResult}
      transactionResult={transactionResult}
      defaultCurrency={profile.defaultCurrency ?? null}
      view={parseTransactionViewParams(searchParams)}
      listQuery={listQuery}
      updateTransactionAction={updateTransaction}
    />
  );
};

export default EditTransactionPage;
