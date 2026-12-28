import 'server-only';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import type { RecurringTransactionsSearchParams } from '@supertool/features/src/recurring-transactions-list/model/parse-recurring-transactions-search-params';
import { parseRecurringTransactionsSearchParams } from '@supertool/features/src/recurring-transactions-list/model/parse-recurring-transactions-search-params';

import type { PageSearchParams } from './page-search-params';

import { getServerPorts } from '../composition/get-server-ports';
import { requireOnboardedProfile } from '../guards/require-onboarded-profile';

interface LoadRecurringTransactionsPageParams {
  locale: string;
  searchParams: PageSearchParams;
}

export interface RecurringTransactionsPageData {
  recurringTransactionsApi: RecurringTransactionsApi;
  params: RecurringTransactionsSearchParams;
}

export const loadRecurringTransactionsPage = async ({
  locale,
  searchParams,
}: LoadRecurringTransactionsPageParams): Promise<RecurringTransactionsPageData> => {
  const { backendApi } = await getServerPorts();
  await requireOnboardedProfile({ backendApi, locale });

  return {
    recurringTransactionsApi: backendApi.recurringTransactions,
    params: parseRecurringTransactionsSearchParams(searchParams),
  };
};
