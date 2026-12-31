import { describe, expect, it } from 'vitest';

import { getDayState } from './get-day-state';

const PAST_DAY = {
  date: '2026-12-29',
  isToday: false,
  isOpen: true,
  entryCount: 1,
  calories: 2000,
  dailyLimit: 2000,
};
const TODAY = { ...PAST_DAY, isToday: true };

describe('getDayState', () => {
  it.each([
    { day: { ...PAST_DAY, calories: 1999 }, limitState: { key: 'within' } },
    { day: PAST_DAY, limitState: { key: 'within' } },
    { day: { ...PAST_DAY, calories: 2001 }, limitState: { key: 'over', calories: 1 } },
    { day: { ...PAST_DAY, dailyLimit: null }, limitState: { key: 'none' } },
    { day: { ...PAST_DAY, calories: 0 }, limitState: { key: 'within' } },
    { day: { ...PAST_DAY, entryCount: 0, calories: 0 }, limitState: { key: 'notRecorded' } },
    {
      day: { ...PAST_DAY, entryCount: 0, calories: 0, dailyLimit: null },
      limitState: { key: 'notRecorded' },
    },
  ])('a past day: $day.calories of $day.dailyLimit, $day.entryCount entries', (testCase) => {
    expect(getDayState(testCase.day)).toEqual({
      isInProgress: false,
      limitState: testCase.limitState,
    });
  });

  it.each([
    { day: { ...TODAY, entryCount: 0, calories: 0 }, limitState: null },
    { day: { ...TODAY, dailyLimit: null }, limitState: null },
    { day: TODAY, limitState: null },
    { day: { ...TODAY, calories: 2001 }, limitState: { key: 'over', calories: 1 } },
  ])('today: $day.calories of $day.dailyLimit', ({ day, limitState }) => {
    expect(getDayState(day)).toEqual({ isInProgress: true, limitState });
  });

  it('says nothing about a closed day', () => {
    expect(getDayState({ ...PAST_DAY, isOpen: false, entryCount: 0, calories: 0 })).toEqual({
      isInProgress: false,
      limitState: null,
    });
  });
});
