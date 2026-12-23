import { describe, expect, it } from 'vitest';

import {
  checkIsEmptyTrend,
  formatMonthLabel,
  getTrendAmount,
  getTrendRange,
  prepareTrendChartData,
} from './trend-chart';

const MONTH = { month: '2025-02', income: '300.10', expense: '120.50' };

describe('getTrendRange', () => {
  it('covers twelve months that end with the month of the date', () => {
    expect(getTrendRange('2025-02-10')).toEqual({ dateFrom: '2024-03-01', dateTo: '2025-02-28' });
  });
});

describe('formatMonthLabel', () => {
  it('names the month in the language of the user', () => {
    expect(formatMonthLabel('2025-02', 'en')).toBe('Feb 25');
    expect(formatMonthLabel('2025-02', 'uk')).toContain('лют');
  });

  it.each(['', 'February', '2025-13', '2025-2', '2025'])(
    'shows the malformed month "%s" as it is',
    (month) => {
      expect(formatMonthLabel(month, 'en')).toBe(month);
    },
  );
});

describe('checkIsEmptyTrend', () => {
  it('is empty only when no month has an amount', () => {
    const emptyMonth = { month: '2025-01', income: '0.00', expense: '0.00' };

    expect(checkIsEmptyTrend([emptyMonth])).toBe(true);
    expect(checkIsEmptyTrend([emptyMonth, MONTH])).toBe(false);
  });
});

describe('the data of the trend chart', () => {
  it('keeps the amounts of the API next to the bar heights', () => {
    expect(prepareTrendChartData([MONTH], 'en')).toEqual([
      {
        label: 'Feb 25',
        income: 300.1,
        expense: 120.5,
        incomeAmount: '300.10',
        expenseAmount: '120.50',
      },
    ]);
  });

  it('finds the amount of a bar by its data key', () => {
    const [datum] = prepareTrendChartData([MONTH], 'en');

    if (datum === undefined) {
      throw new Error('The month has no datum');
    }

    expect(getTrendAmount(datum, 'income')).toBe('300.10');
    expect(getTrendAmount(datum, 'expense')).toBe('120.50');
  });
});
