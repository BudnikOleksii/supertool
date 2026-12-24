import { FIRST_PAGE, MAX_PAGE } from '@supertool/config/src/api-limits/pagination';

export const parsePageParam = (value: string | undefined): number => {
  const page = Number(value);

  if (!Number.isInteger(page) || page < FIRST_PAGE) {
    return FIRST_PAGE;
  }

  return Math.min(page, MAX_PAGE);
};
