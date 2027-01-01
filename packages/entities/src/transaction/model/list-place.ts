import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';

import { parsePageParam } from './parse-page-param';
import { parseSearchParam } from './parse-search-param';
import { PAGE_SEARCH_PARAM, SEARCH_SEARCH_PARAM } from './search-params';

export interface ListPlace {
  search: string | undefined;
  page: number;
}

export const parseListPlace = (
  searchParams: Record<string, string | string[] | undefined>,
  searchMaxLength: number,
): ListPlace => ({
  search: parseSearchParam(
    normalizeSearchParam(searchParams[SEARCH_SEARCH_PARAM]),
    searchMaxLength,
  ),
  page: parsePageParam(normalizeSearchParam(searchParams[PAGE_SEARCH_PARAM])),
});

export const buildListPlaceQuery = ({ search, page }: ListPlace): Record<string, string> => ({
  ...(search === undefined ? {} : { [SEARCH_SEARCH_PARAM]: search }),
  ...(page > FIRST_PAGE ? { [PAGE_SEARCH_PARAM]: String(page) } : {}),
});
