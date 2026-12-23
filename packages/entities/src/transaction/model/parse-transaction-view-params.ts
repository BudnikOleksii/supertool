import { TRANSACTION_SEARCH_MAX_LENGTH } from '@supertool/config/src/api-limits/transaction-search';
import {
  DEFAULT_SORT_BY,
  DEFAULT_SORT_ORDER,
  TRANSACTION_SORT_BY_LIST,
  TRANSACTION_SORT_ORDER_LIST,
} from '@supertool/config/src/api-limits/transaction-sort';
import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';

import type { TransactionViewParams } from './build-transactions-redirect-query';

import {
  CATEGORY_SEARCH_PARAM,
  SEARCH_SEARCH_PARAM,
  SORT_BY_SEARCH_PARAM,
  SORT_ORDER_SEARCH_PARAM,
  TYPE_SEARCH_PARAM,
} from './search-params';
import { TRANSACTION_TYPE_LIST } from './transaction-type';

const SEARCH_CLAMP_START = 0;

const findListed = <TValue extends string>(
  valueList: readonly TValue[],
  value: string | undefined,
): TValue | undefined => valueList.find((listedValue) => listedValue === value);

const parseSearch = (value: string | undefined): string | undefined =>
  value?.trim().slice(SEARCH_CLAMP_START, TRANSACTION_SEARCH_MAX_LENGTH) || undefined;

export const parseTransactionViewParams = (
  searchParams: Record<string, string | string[] | undefined>,
): TransactionViewParams => {
  const getParam = (name: string): string | undefined => normalizeSearchParam(searchParams[name]);

  return {
    type: findListed(TRANSACTION_TYPE_LIST, getParam(TYPE_SEARCH_PARAM)),
    categoryId: getParam(CATEGORY_SEARCH_PARAM)?.trim() || undefined,
    search: parseSearch(getParam(SEARCH_SEARCH_PARAM)),
    sortBy: findListed(TRANSACTION_SORT_BY_LIST, getParam(SORT_BY_SEARCH_PARAM)) ?? DEFAULT_SORT_BY,
    sortOrder:
      findListed(TRANSACTION_SORT_ORDER_LIST, getParam(SORT_ORDER_SEARCH_PARAM)) ??
      DEFAULT_SORT_ORDER,
  };
};
