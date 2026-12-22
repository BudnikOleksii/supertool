import { FIRST_PAGE, MAX_PAGE } from '@supertool/config/src/api-limits/pagination';
import { TRANSACTION_SEARCH_MAX_LENGTH } from '@supertool/config/src/api-limits/transaction-search';
import {
  DEFAULT_SORT_BY,
  DEFAULT_SORT_ORDER,
  TRANSACTION_SORT_BY_LIST,
  TRANSACTION_SORT_ORDER_LIST,
} from '@supertool/config/src/api-limits/transaction-sort';
import type {
  TransactionSortBy,
  TransactionSortOrder,
} from '@supertool/config/src/api-limits/transaction-sort';
import type { TransactionType } from '@supertool/core/src/api-contract/types.gen';
import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import {
  CATEGORY_SEARCH_PARAM,
  PAGE_SEARCH_PARAM,
  SEARCH_SEARCH_PARAM,
  SORT_BY_SEARCH_PARAM,
  SORT_ORDER_SEARCH_PARAM,
  TYPE_SEARCH_PARAM,
} from '@supertool/entities/src/transaction/model/search-params';
import { TRANSACTION_TYPE_LIST } from '@supertool/entities/src/transaction/model/transaction-type';

type RawSearchParams = Record<string, string | string[] | undefined>;

export interface TransactionsSearchParams {
  period: string;
  page: number;
  type?: TransactionType | undefined;
  categoryId?: string | undefined;
  search?: string | undefined;
  sortBy: TransactionSortBy;
  sortOrder: TransactionSortOrder;
}

const parsePage = (value: string | undefined): number => {
  const parsedPage = Number(value);

  if (!Number.isInteger(parsedPage) || parsedPage < FIRST_PAGE) {
    return FIRST_PAGE;
  }

  return Math.min(parsedPage, MAX_PAGE);
};

const parseType = (value: string | undefined): TransactionType | undefined =>
  TRANSACTION_TYPE_LIST.find((type) => type === value);

const parseCategoryId = (value: string | undefined): string | undefined =>
  value?.trim() || undefined;

const SEARCH_CLAMP_START = 0;

const parseSearch = (value: string | undefined): string | undefined => {
  const trimmed = value?.trim();

  if (!trimmed) {
    return undefined;
  }

  return trimmed.slice(SEARCH_CLAMP_START, TRANSACTION_SEARCH_MAX_LENGTH);
};

const parseSortBy = (value: string | undefined): TransactionSortBy =>
  TRANSACTION_SORT_BY_LIST.find((sortBy) => sortBy === value) ?? DEFAULT_SORT_BY;

const parseSortOrder = (value: string | undefined): TransactionSortOrder =>
  TRANSACTION_SORT_ORDER_LIST.find((sortOrder) => sortOrder === value) ?? DEFAULT_SORT_ORDER;

export const parseTransactionsSearchParams = (
  searchParams: RawSearchParams,
  period: string,
): TransactionsSearchParams => ({
  period,
  page: parsePage(normalizeSearchParam(searchParams[PAGE_SEARCH_PARAM])),
  type: parseType(normalizeSearchParam(searchParams[TYPE_SEARCH_PARAM])),
  categoryId: parseCategoryId(normalizeSearchParam(searchParams[CATEGORY_SEARCH_PARAM])),
  search: parseSearch(normalizeSearchParam(searchParams[SEARCH_SEARCH_PARAM])),
  sortBy: parseSortBy(normalizeSearchParam(searchParams[SORT_BY_SEARCH_PARAM])),
  sortOrder: parseSortOrder(normalizeSearchParam(searchParams[SORT_ORDER_SEARCH_PARAM])),
});
