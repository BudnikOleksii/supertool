const SEARCH_CLAMP_START = 0;

export const parseSearchParam = (
  value: string | undefined,
  maxLength: number,
): string | undefined => value?.trim().slice(SEARCH_CLAMP_START, maxLength) || undefined;
