import { Test } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ENV } from '../../app/env.schema';
import { UsersService } from '../users/users.service';
import { AnalyticsScopeService } from './analytics-scope.service';

const MID_JANUARY = '2027-01-15T12:00:00.000Z';
const LAST_MOMENT_OF_JANUARY_IN_KYIV = '2027-01-31T21:59:59.999Z';
const FIRST_MOMENT_OF_FEBRUARY_IN_KYIV = '2027-01-31T22:00:00.000Z';
const JANUARY = { dateFrom: '2027-01-01', dateTo: '2027-01-31' };
const FEBRUARY = { dateFrom: '2027-02-01', dateTo: '2027-02-28' };

const usersService = { findDefaultCurrency: vi.fn() };

const createService = async (timeZone = 'Europe/Kyiv'): Promise<AnalyticsScopeService> => {
  const moduleRef = await Test.createTestingModule({
    providers: [
      AnalyticsScopeService,
      { provide: UsersService, useValue: usersService },
      { provide: ENV, useValue: { APP_TIME_ZONE: timeZone } },
    ],
  }).compile();

  return moduleRef.get(AnalyticsScopeService);
};

const setNow = (moment: string): void => {
  vi.useFakeTimers({ now: new Date(moment), toFake: ['Date'] });
};

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('AnalyticsScopeService.findDefaultCurrency', () => {
  it.each(['UAH', null])('answers with the default currency %s of the user', async (currency) => {
    usersService.findDefaultCurrency.mockResolvedValue(currency);
    const service = await createService();

    await expect(service.findDefaultCurrency('user-id')).resolves.toBe(currency);
    expect(usersService.findDefaultCurrency).toHaveBeenCalledWith('user-id');
  });
});

describe('AnalyticsScopeService.checkIsCurrentMonth', () => {
  it.each([
    { title: 'the whole current month', range: JANUARY, expected: true },
    {
      title: 'a range that starts after the first day',
      range: { ...JANUARY, dateFrom: '2027-01-02' },
      expected: false,
    },
    {
      title: 'a range that ends before the last day',
      range: { ...JANUARY, dateTo: '2027-01-30' },
      expected: false,
    },
    {
      title: 'a range that starts in the month before',
      range: { ...JANUARY, dateFrom: '2026-12-01' },
      expected: false,
    },
    {
      title: 'a range that ends in the month after',
      range: { ...JANUARY, dateTo: FEBRUARY.dateTo },
      expected: false,
    },
    {
      title: 'the month before',
      range: { dateFrom: '2026-12-01', dateTo: '2026-12-31' },
      expected: false,
    },
    { title: 'the month after', range: FEBRUARY, expected: false },
    {
      title: 'the same month of another year',
      range: { dateFrom: '2026-01-01', dateTo: '2026-01-31' },
      expected: false,
    },
  ])('answers $expected for $title', async ({ range, expected }) => {
    setNow(MID_JANUARY);
    const service = await createService();

    expect(service.checkIsCurrentMonth(range)).toBe(expected);
  });

  it.each([
    { moment: LAST_MOMENT_OF_JANUARY_IN_KYIV, timeZone: 'Europe/Kyiv', current: 'January' },
    { moment: FIRST_MOMENT_OF_FEBRUARY_IN_KYIV, timeZone: 'Europe/Kyiv', current: 'February' },
    { moment: FIRST_MOMENT_OF_FEBRUARY_IN_KYIV, timeZone: 'UTC', current: 'January' },
  ])('takes $current as current at $moment in $timeZone', async ({ moment, timeZone, current }) => {
    setNow(moment);
    const service = await createService(timeZone);

    expect(service.checkIsCurrentMonth(JANUARY)).toBe(current === 'January');
    expect(service.checkIsCurrentMonth(FEBRUARY)).toBe(current === 'February');
  });

  it('follows the clock of a running service into the next month', async () => {
    setNow(LAST_MOMENT_OF_JANUARY_IN_KYIV);
    const service = await createService();
    expect(service.checkIsCurrentMonth(JANUARY)).toBe(true);

    vi.setSystemTime(new Date(FIRST_MOMENT_OF_FEBRUARY_IN_KYIV));

    expect(service.checkIsCurrentMonth(JANUARY)).toBe(false);
    expect(service.checkIsCurrentMonth(FEBRUARY)).toBe(true);
  });
});
