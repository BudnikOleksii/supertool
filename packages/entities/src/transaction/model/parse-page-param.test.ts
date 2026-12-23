import { describe, expect, it } from 'vitest';

import { FIRST_PAGE, MAX_PAGE } from '@supertool/config/src/api-limits/pagination';

import { parsePageParam } from './parse-page-param';

const THIRD_PAGE = 3;
const PAGE_STEP = 1;

describe('parsePageParam', () => {
  it('reads the number of a page', () => {
    expect(parsePageParam('3')).toBe(THIRD_PAGE);
  });

  it.each([undefined, '', 'abc', '0', '-1', '1.5'])('opens the first page for %j', (value) => {
    expect(parsePageParam(value)).toBe(FIRST_PAGE);
  });

  it('stops at the last page that the API accepts', () => {
    expect(parsePageParam(String(MAX_PAGE + PAGE_STEP))).toBe(MAX_PAGE);
  });
});
