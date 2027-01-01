import { describe, expect, it } from 'vitest';

import { parseListPeriod } from './parse-list-period';

const PERIOD = '2025-02';

describe('parseListPeriod', () => {
  it.each([
    { searchParams: { period: PERIOD }, listPeriod: { isAllMonths: false, period: PERIOD } },
    {
      searchParams: { period: PERIOD, allMonths: 'true' },
      listPeriod: { isAllMonths: true, period: PERIOD },
    },
    {
      searchParams: { period: PERIOD, allMonths: 'false' },
      listPeriod: { isAllMonths: false, period: PERIOD },
    },
    {
      searchParams: { period: PERIOD, allMonths: '1' },
      listPeriod: { isAllMonths: false, period: PERIOD },
    },
    { searchParams: { allMonths: 'true' }, listPeriod: { isAllMonths: true } },
    { searchParams: { period: '1999-12', allMonths: 'true' }, listPeriod: { isAllMonths: true } },
    { searchParams: { period: 'soon', allMonths: 'true' }, listPeriod: { isAllMonths: true } },
    { searchParams: {}, listPeriod: { isAllMonths: false } },
    {
      searchParams: { period: [PERIOD, '2025-03'], allMonths: ['true', 'false'] },
      listPeriod: { isAllMonths: true, period: PERIOD },
    },
    {
      searchParams: { period: ['soon', PERIOD], allMonths: ['false', 'true'] },
      listPeriod: { isAllMonths: false },
    },
  ])('reads $searchParams as $listPeriod', ({ searchParams, listPeriod }) => {
    expect(parseListPeriod(searchParams)).toStrictEqual(listPeriod);
  });
});
