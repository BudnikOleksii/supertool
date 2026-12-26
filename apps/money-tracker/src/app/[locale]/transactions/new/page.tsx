import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { requireOnboardedProfile } from '@supertool/app-shell/src/guards/require-onboarded-profile';
import { createTransaction } from '@supertool/app-shell/src/server-actions/transaction-form';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { COPY_FROM_SEARCH_PARAM } from '@supertool/config/src/routes/routes';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';
import { parseTransactionViewParams } from '@supertool/entities/src/transaction/model/parse-transaction-view-params';
import { fetchTransaction } from '@supertool/features/src/transaction-form/api/fetch-transaction';
import { parseListQuery } from '@supertool/features/src/transaction-form/model/parse-list-query';
import { TransactionNewScreen } from '@supertool/surfaces/src/transactions/ui/TransactionNewScreen';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = preparePageMetadata(
  `${I18N_NAMESPACE.transactionsSurface}.new.title`,
);

const NewTransactionPage: FC<Props> = async (props) => {
  const [{ locale }, searchParams] = await Promise.all([props.params, props.searchParams]);

  setRequestLocale(locale);

  const { backendApi } = await getServerPorts();
  const profile = await requireOnboardedProfile({ backendApi, locale });

  const copyFromValue = searchParams[COPY_FROM_SEARCH_PARAM];
  const copyFromId =
    typeof copyFromValue === 'string' && copyFromValue.trim() !== '' ? copyFromValue : null;
  const [categoryListResult, copyFromResult] = await Promise.all([
    fetchCategoryList(backendApi.categories, locale),
    copyFromId === null
      ? Promise.resolve(null)
      : fetchTransaction(backendApi.transactions, copyFromId, locale),
  ]);

  return (
    <TransactionNewScreen
      categoryListResult={categoryListResult}
      copyFromResult={copyFromResult}
      defaultCurrency={profile.defaultCurrency ?? null}
      view={parseTransactionViewParams(searchParams)}
      listQuery={parseListQuery(searchParams)}
      createTransactionAction={createTransaction}
    />
  );
};

export default NewTransactionPage;
