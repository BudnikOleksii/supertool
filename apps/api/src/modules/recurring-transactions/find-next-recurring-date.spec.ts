import { describe, expect, it } from 'vitest';

import type { RecurrenceInterval } from '../../database/schemas/enums';
import type { RecurrenceRule } from './find-next-recurring-date';

import { RECURRENCE_INTERVAL_LIST } from '../../database/schemas/enums';
import { findLastRecurringDate, findNextRecurringDate } from './find-next-recurring-date';

interface RhythmCase {
  interval: RecurrenceInterval;
  step: number;
  startDate: string;
  fromDate: string;
  expectedDate: string;
}

interface LastDateCase extends RecurrenceRule {
  expectedDate: string | null;
}

const RHYTHM_CASE_LIST: RhythmCase[] = [
  {
    interval: 'day',
    step: 1,
    startDate: '2027-01-01',
    fromDate: '2027-01-05',
    expectedDate: '2027-01-05',
  },
  {
    interval: 'day',
    step: 3,
    startDate: '2027-01-01',
    fromDate: '2027-01-04',
    expectedDate: '2027-01-04',
  },
  {
    interval: 'day',
    step: 3,
    startDate: '2027-01-01',
    fromDate: '2027-01-05',
    expectedDate: '2027-01-07',
  },
  {
    interval: 'day',
    step: 3,
    startDate: '2027-01-01',
    fromDate: '2027-01-06',
    expectedDate: '2027-01-07',
  },
  {
    interval: 'day',
    step: 1,
    startDate: '0100-01-01',
    fromDate: '2027-01-05',
    expectedDate: '2027-01-05',
  },
  {
    interval: 'week',
    step: 1,
    startDate: '2026-12-21',
    fromDate: '2027-01-04',
    expectedDate: '2027-01-04',
  },
  {
    interval: 'week',
    step: 1,
    startDate: '2026-12-21',
    fromDate: '2027-01-05',
    expectedDate: '2027-01-11',
  },
  {
    interval: 'week',
    step: 1,
    startDate: '2026-12-21',
    fromDate: '2027-01-03',
    expectedDate: '2027-01-04',
  },
  {
    interval: 'week',
    step: 2,
    startDate: '2026-12-21',
    fromDate: '2026-12-22',
    expectedDate: '2027-01-04',
  },
  {
    interval: 'week',
    step: 2,
    startDate: '2026-12-21',
    fromDate: '2027-01-03',
    expectedDate: '2027-01-04',
  },
  {
    interval: 'week',
    step: 2,
    startDate: '2026-12-21',
    fromDate: '2027-01-04',
    expectedDate: '2027-01-04',
  },
  {
    interval: 'week',
    step: 2,
    startDate: '2026-12-21',
    fromDate: '2027-01-05',
    expectedDate: '2027-01-18',
  },
  {
    interval: 'month',
    step: 1,
    startDate: '2026-01-05',
    fromDate: '2027-03-04',
    expectedDate: '2027-03-05',
  },
  {
    interval: 'month',
    step: 1,
    startDate: '2026-01-05',
    fromDate: '2027-03-05',
    expectedDate: '2027-03-05',
  },
  {
    interval: 'month',
    step: 1,
    startDate: '2026-01-05',
    fromDate: '2027-03-06',
    expectedDate: '2027-04-05',
  },
  {
    interval: 'month',
    step: 1,
    startDate: '2026-01-05',
    fromDate: '2026-12-06',
    expectedDate: '2027-01-05',
  },
  {
    interval: 'month',
    step: 1,
    startDate: '2027-01-31',
    fromDate: '2027-02-01',
    expectedDate: '2027-02-28',
  },
  {
    interval: 'month',
    step: 1,
    startDate: '2027-01-31',
    fromDate: '2027-02-28',
    expectedDate: '2027-02-28',
  },
  {
    interval: 'month',
    step: 1,
    startDate: '2027-01-31',
    fromDate: '2027-03-01',
    expectedDate: '2027-03-31',
  },
  {
    interval: 'month',
    step: 1,
    startDate: '2027-01-31',
    fromDate: '2027-04-01',
    expectedDate: '2027-04-30',
  },
  {
    interval: 'month',
    step: 1,
    startDate: '2028-01-31',
    fromDate: '2028-02-01',
    expectedDate: '2028-02-29',
  },
  {
    interval: 'month',
    step: 3,
    startDate: '2027-01-31',
    fromDate: '2027-02-01',
    expectedDate: '2027-04-30',
  },
  {
    interval: 'month',
    step: 3,
    startDate: '2027-01-31',
    fromDate: '2027-04-29',
    expectedDate: '2027-04-30',
  },
  {
    interval: 'month',
    step: 3,
    startDate: '2027-01-31',
    fromDate: '2027-04-30',
    expectedDate: '2027-04-30',
  },
  {
    interval: 'month',
    step: 3,
    startDate: '2027-01-31',
    fromDate: '2027-05-01',
    expectedDate: '2027-07-31',
  },
  {
    interval: 'year',
    step: 1,
    startDate: '2028-02-29',
    fromDate: '2028-03-01',
    expectedDate: '2029-02-28',
  },
  {
    interval: 'year',
    step: 1,
    startDate: '2028-02-29',
    fromDate: '2029-02-28',
    expectedDate: '2029-02-28',
  },
  {
    interval: 'year',
    step: 1,
    startDate: '2028-02-29',
    fromDate: '2029-02-27',
    expectedDate: '2029-02-28',
  },
  {
    interval: 'year',
    step: 1,
    startDate: '2028-02-29',
    fromDate: '2031-03-01',
    expectedDate: '2032-02-29',
  },
  {
    interval: 'year',
    step: 2,
    startDate: '2026-06-15',
    fromDate: '2028-06-14',
    expectedDate: '2028-06-15',
  },
  {
    interval: 'year',
    step: 2,
    startDate: '2026-06-15',
    fromDate: '2028-06-15',
    expectedDate: '2028-06-15',
  },
  {
    interval: 'year',
    step: 2,
    startDate: '2026-06-15',
    fromDate: '2028-06-16',
    expectedDate: '2030-06-15',
  },
];

const LAST_DATE_CASE_LIST: LastDateCase[] = [
  {
    interval: 'month',
    step: 1,
    startDate: '2027-01-31',
    endDate: null,
    expectedDate: null,
  },
  {
    interval: 'day',
    step: 1,
    startDate: '2027-01-01',
    endDate: '2027-01-10',
    expectedDate: '2027-01-10',
  },
  {
    interval: 'day',
    step: 3,
    startDate: '2027-01-01',
    endDate: '2027-01-09',
    expectedDate: '2027-01-07',
  },
  {
    interval: 'week',
    step: 2,
    startDate: '2026-12-21',
    endDate: '2027-01-04',
    expectedDate: '2027-01-04',
  },
  {
    interval: 'week',
    step: 2,
    startDate: '2026-12-21',
    endDate: '2027-01-10',
    expectedDate: '2027-01-04',
  },
  {
    interval: 'week',
    step: 2,
    startDate: '2026-12-21',
    endDate: '2027-01-03',
    expectedDate: '2026-12-21',
  },
  {
    interval: 'month',
    step: 1,
    startDate: '2027-01-31',
    endDate: '2027-01-31',
    expectedDate: '2027-01-31',
  },
  {
    interval: 'month',
    step: 1,
    startDate: '2027-01-31',
    endDate: '2027-02-27',
    expectedDate: '2027-01-31',
  },
  {
    interval: 'month',
    step: 1,
    startDate: '2027-01-31',
    endDate: '2027-02-28',
    expectedDate: '2027-02-28',
  },
  {
    interval: 'month',
    step: 1,
    startDate: '2027-01-31',
    endDate: '2027-03-30',
    expectedDate: '2027-02-28',
  },
  {
    interval: 'month',
    step: 3,
    startDate: '2027-01-31',
    endDate: '2027-08-01',
    expectedDate: '2027-07-31',
  },
  {
    interval: 'month',
    step: 1,
    startDate: '2026-12-28',
    endDate: '2027-02-10',
    expectedDate: '2027-01-28',
  },
  {
    interval: 'year',
    step: 1,
    startDate: '2028-02-29',
    endDate: '2029-02-27',
    expectedDate: '2028-02-29',
  },
  {
    interval: 'year',
    step: 1,
    startDate: '2028-02-29',
    endDate: '2029-12-31',
    expectedDate: '2029-02-28',
  },
  {
    interval: 'year',
    step: 2,
    startDate: '2028-02-29',
    endDate: '2033-01-01',
    expectedDate: '2032-02-29',
  },
];

describe('findNextRecurringDate', () => {
  it.each(RHYTHM_CASE_LIST)(
    'every $step $interval from $startDate, read on $fromDate, is next on $expectedDate',
    ({ expectedDate, ...rule }) => {
      expect(findNextRecurringDate({ ...rule, endDate: null })).toBe(expectedDate);
    },
  );

  it.each(RECURRENCE_INTERVAL_LIST)(
    'starts on a start date on that day or later with the interval %s',
    (interval) => {
      const rule = { interval, step: 2, endDate: null, fromDate: '2027-01-31' };

      expect(findNextRecurringDate({ ...rule, startDate: '2027-01-31' })).toBe('2027-01-31');
      expect(findNextRecurringDate({ ...rule, startDate: '2027-02-01' })).toBe('2027-02-01');
      expect(findNextRecurringDate({ ...rule, startDate: '2099-12-31' })).toBe('2099-12-31');
    },
  );

  it.each([
    ['on the next date', '2027-04-05', '2027-04-05'],
    ['one day before the next date', '2027-04-04', null],
    ['in the past', '2026-12-05', null],
  ])('with an end date %s', (_name, endDate, expectedDate) => {
    const actualDate = findNextRecurringDate({
      interval: 'month',
      step: 1,
      startDate: '2026-01-05',
      fromDate: '2027-03-06',
      endDate,
    });

    expect(actualDate).toBe(expectedDate);
  });
});

describe('findLastRecurringDate', () => {
  it.each(LAST_DATE_CASE_LIST)(
    'every $step $interval from $startDate to $endDate, the last date is $expectedDate',
    ({ expectedDate, ...rule }) => {
      expect(findLastRecurringDate(rule)).toBe(expectedDate);
    },
  );
});
