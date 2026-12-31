import type { AnyColumn, SQL } from 'drizzle-orm';

import { ilike } from 'drizzle-orm';

const LIKE_METACHARACTER_PATTERN = /[\\%_]/gu;

const escapeLikePattern = (value: string): string =>
  value.replace(LIKE_METACHARACTER_PATTERN, String.raw`\$&`);

export const buildSearchCondition = (
  column: AnyColumn,
  search: string | undefined,
): SQL | undefined => {
  const normalizedSearch = search?.trim();

  if (normalizedSearch === undefined || normalizedSearch === '') {
    return undefined;
  }

  return ilike(column, `%${escapeLikePattern(normalizedSearch)}%`);
};
