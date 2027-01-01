import {
  checkIsPeriodWithinBounds,
  checkIsValidPeriod,
} from '@supertool/entities/src/period/model/period';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';

interface GetShownPeriodParams {
  latestQuery: string;
  period: string;
  maxPeriod: string;
}

export const getShownPeriod = ({
  latestQuery,
  period,
  maxPeriod,
}: GetShownPeriodParams): string => {
  const latestPeriod = new URLSearchParams(latestQuery).get(PERIOD_SEARCH_PARAM);

  return latestPeriod !== null &&
    checkIsValidPeriod(latestPeriod) &&
    checkIsPeriodWithinBounds(latestPeriod, maxPeriod)
    ? latestPeriod
    : period;
};
