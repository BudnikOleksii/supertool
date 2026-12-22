import 'server-only';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';

import {
  checkIsValidPeriod,
  formatPeriod,
  getCurrentPeriod,
  getPeriodFromDate,
  parsePeriod,
} from '../model/period';
import { fetchLatestTransactionDate } from './fetch-latest-transaction-date';

export const resolveDefaultPeriod = async (
  transactionsApi: TransactionsApi,
  rawPeriod: string | undefined,
  locale: string,
): Promise<string> => {
  if (rawPeriod !== undefined && checkIsValidPeriod(rawPeriod)) {
    return formatPeriod(parsePeriod(rawPeriod));
  }

  const latestDate = await fetchLatestTransactionDate(transactionsApi, locale);

  if (latestDate === null) {
    return getCurrentPeriod();
  }

  const latestPeriod = getPeriodFromDate(latestDate);
  const currentPeriod = getCurrentPeriod();

  return latestPeriod < currentPeriod ? latestPeriod : currentPeriod;
};
