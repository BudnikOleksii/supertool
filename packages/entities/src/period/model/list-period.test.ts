import { describe, expect, it } from 'vitest';

import { buildPeriodQuery, checkIsAllMonths, getListDateRange } from './list-period';

const PERIOD = '2024-02';

describe('checkIsAllMonths', () => {
  it.each([
    ['true', true],
    ['false', false],
    ['1', false],
    ['TRUE', false],
    ['', false],
    [null, false],
    [undefined, false],
  ])('reads %j as %j', (value, isAllMonths) => {
    expect(checkIsAllMonths(value)).toBe(isAllMonths);
  });
});

describe('getListDateRange', () => {
  it('spans the month', () => {
    expect(getListDateRange({ period: PERIOD, isAllMonths: false })).toStrictEqual({
      dateFrom: '2024-02-01',
      dateTo: '2024-02-29',
    });
  });

  it('has no dates for all months', () => {
    expect(getListDateRange({ period: PERIOD, isAllMonths: true })).toStrictEqual({});
  });
});

describe('buildPeriodQuery', () => {
  it('holds only the month while one month is shown', () => {
    expect(buildPeriodQuery({ period: PERIOD, isAllMonths: false })).toStrictEqual({
      period: PERIOD,
    });
  });

  it('holds the mode and the month for all months', () => {
    expect(buildPeriodQuery({ period: PERIOD, isAllMonths: true })).toStrictEqual({
      period: PERIOD,
      allMonths: 'true',
    });
  });

  it.each([
    { isAllMonths: true, query: { allMonths: 'true' } },
    { isAllMonths: false, query: {} },
  ])('names no month when none is known, with the mode $isAllMonths', ({ isAllMonths, query }) => {
    expect(buildPeriodQuery({ isAllMonths })).toStrictEqual(query);
    expect(buildPeriodQuery({ period: undefined, isAllMonths })).toStrictEqual(query);
  });
});
