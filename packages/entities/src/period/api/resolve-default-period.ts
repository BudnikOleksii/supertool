import 'server-only';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';

import {
  checkIsPeriodWithinBounds,
  checkIsSelectablePeriod,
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
  if (rawPeriod !== undefined && checkIsSelectablePeriod(rawPeriod)) {
    return formatPeriod(parsePeriod(rawPeriod));
  }

  const latestDate = await fetchLatestTransactionDate(transactionsApi, locale);

  if (latestDate === null) {
    return getCurrentPeriod();
  }

  const latestPeriod = getPeriodFromDate(latestDate);
  const currentPeriod = getCurrentPeriod();

  return checkIsPeriodWithinBounds(latestPeriod, currentPeriod) ? latestPeriod : currentPeriod;
};
