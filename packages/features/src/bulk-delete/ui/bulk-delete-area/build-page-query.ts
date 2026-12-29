import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';

export const buildPageQuery = (search: string, page: number): Record<string, string> => {
  const next = new URLSearchParams(search);

  if (page > FIRST_PAGE) {
    next.set(PAGE_SEARCH_PARAM, String(page));
  } else {
    next.delete(PAGE_SEARCH_PARAM);
  }

  return Object.fromEntries(next);
};
