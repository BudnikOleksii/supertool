import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { requireOnboardedProfile } from '@supertool/app-shell/src/guards/require-onboarded-profile';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import { resolveDefaultPeriod } from '@supertool/entities/src/period/api/resolve-default-period';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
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

  const { backendApi } = await getServerPorts();
  await requireOnboardedProfile({ backendApi, locale });

  const period = await resolveDefaultPeriod(
    backendApi.transactions,
    normalizeSearchParam(searchParams[PERIOD_SEARCH_PARAM]),
    locale,
  );

  return (
    <TransactionsByCategoryScreen
      analyticsApi={backendApi.analytics}
      period={period}
      locale={locale}
    />
  );
};

export default TransactionsByCategoryPage;
