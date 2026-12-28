import { describe, expect, it } from 'vitest';

import type { RecurrenceInterval } from '../../database/schemas/enums';

import { findDueDateList } from './find-due-date-list';

interface DueDateCase {
  name: string;
  interval: RecurrenceInterval;
  step?: number;
  startDate: string;
  endDate?: string;
  fromDate: string;
  today: string;
  expectedDateList: string[];
}

const DUE_DATE_CASE_LIST: DueDateCase[] = [
  {
    name: 'a monthly rule from the 31st over a February',
    interval: 'month',
    startDate: '2027-01-31',
    fromDate: '2027-02-01',
    today: '2027-04-01',
    expectedDateList: ['2027-02-28', '2027-03-31'],
  },
  {
    name: 'a monthly rule from the 31st over a February with 29 days',
    interval: 'month',
    startDate: '2027-01-31',
    fromDate: '2028-02-01',
    today: '2028-04-01',
    expectedDateList: ['2028-02-29', '2028-03-31'],
  },
  {
    name: 'a date on the first day and a date on today',
    interval: 'month',
    startDate: '2026-01-05',
    fromDate: '2027-01-05',
    today: '2027-02-05',
    expectedDateList: ['2027-01-05', '2027-02-05'],
  },
  {
    name: 'no date one day before the first day and one day after today',
    interval: 'month',
    startDate: '2026-01-05',
    fromDate: '2027-01-06',
    today: '2027-02-04',
    expectedDateList: [],
  },
  {
    name: 'a start date years ago, one day before the first date that counts',
    interval: 'month',
    startDate: '2020-01-05',
    fromDate: '2026-12-28',
    today: '2027-01-04',
    expectedDateList: [],
  },
  {
    name: 'a start date years ago, on the first date that counts',
    interval: 'month',
    startDate: '2020-01-05',
    fromDate: '2026-12-28',
    today: '2027-01-05',
    expectedDateList: ['2027-01-05'],
  },
  {
    name: 'a daily rule',
    interval: 'day',
    startDate: '2020-01-01',
    fromDate: '2026-12-30',
    today: '2027-01-02',
    expectedDateList: ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'],
  },
  {
    name: 'a rule every 2 weeks',
    interval: 'week',
    step: 2,
    startDate: '2026-12-21',
    fromDate: '2026-12-22',
    today: '2027-02-01',
    expectedDateList: ['2027-01-04', '2027-01-18', '2027-02-01'],
  },
  {
    name: 'a yearly rule from 29 February',
    interval: 'year',
    startDate: '2028-02-29',
    fromDate: '2028-02-29',
    today: '2032-03-01',
    expectedDateList: ['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29'],
  },
  {
    name: 'a start date in the future',
    interval: 'day',
    startDate: '2027-01-02',
    fromDate: '2026-12-28',
    today: '2027-01-01',
    expectedDateList: [],
  },
  {
    name: 'an end date on a date',
    interval: 'month',
    startDate: '2026-01-05',
    endDate: '2027-02-05',
    fromDate: '2027-01-01',
    today: '2027-04-01',
    expectedDateList: ['2027-01-05', '2027-02-05'],
  },
  {
    name: 'an end date one day before a date',
    interval: 'month',
    startDate: '2026-01-05',
    endDate: '2027-02-04',
    fromDate: '2027-01-01',
    today: '2027-04-01',
    expectedDateList: ['2027-01-05'],
  },
  {
    name: 'an end date before the first day',
    interval: 'day',
    startDate: '2026-01-05',
    endDate: '2026-12-31',
    fromDate: '2027-01-01',
    today: '2027-04-01',
    expectedDateList: [],
  },
  {
    name: 'a first day after today',
    interval: 'day',
    startDate: '2026-01-05',
    fromDate: '2027-01-02',
    today: '2027-01-01',
    expectedDateList: [],
  },
];

describe('findDueDateList', () => {
  it.each(DUE_DATE_CASE_LIST)(
    'finds the dates of $name',
    ({ interval, step = 1, startDate, endDate = null, fromDate, today, expectedDateList }) => {
      expect(findDueDateList({ interval, step, startDate, endDate, fromDate, today })).toEqual(
        expectedDateList,
      );
    },
  );
});
