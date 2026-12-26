import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { loadTransactionsByCategoryPage } from '@supertool/app-shell/src/page-loaders/load-transactions-by-category-page';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { TransactionsByCategoryScreen } from '@supertool/surfaces/src/transactions/ui/TransactionsByCategoryScreen';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = preparePageMetadata(
  `${I18N_NAMESPACE.transactionsSurface}.byCategory.title`,
);

const TransactionsByCategoryPage: FC<Props> = async (props) => {
  const [{ locale }, searchParams] = await Promise.all([props.params, props.searchParams]);

  setRequestLocale(locale);

  const { analyticsApi, period } = await loadTransactionsByCategoryPage({ locale, searchParams });

  return (
    <TransactionsByCategoryScreen analyticsApi={analyticsApi} period={period} locale={locale} />
  );
};

export default TransactionsByCategoryPage;
