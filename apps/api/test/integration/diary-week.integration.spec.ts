import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { buildTestUser } from '../helpers/auth-client.js';
import {
  authClient,
  httpClient,
  setNow,
  startApiWithoutTimer,
  startDatabase,
  stopDatabase,
} from '../helpers/fixed-date-api.js';
import { BOOT_TIMEOUT_MS } from '../helpers/postgres-container.js';

interface Day {
  date: string;
  isToday: boolean;
  isOpen: boolean;
  entryCount: number;
  calories: number;
  dailyLimit: number | null;
}

interface Food {
  date: string;
  calories: number;
}

interface Week {
  todayDate: string;
  dayList: Day[];
}

const MONDAY = '2026-12-28';
const TUESDAY = '2026-12-29';
const WEDNESDAY = '2026-12-30';
const THURSDAY = '2026-12-31';
const FRIDAY = '2027-01-01';
const SUNDAY = '2027-01-03';
const DATE_LIST = [MONDAY, TUESDAY, WEDNESDAY, THURSDAY, FRIDAY, '2027-01-02', SUNDAY];
const MONDAY_MOMENT = '2026-12-27T22:30:00Z';
const WEDNESDAY_MOMENT = '2026-12-30T10:00:00Z';
const FRIDAY_MOMENT = '2027-01-01T10:00:00Z';
const SUNDAY_MOMENT = '2027-01-03T21:30:00Z';
const FIRST_LIMIT = 2000;
const SECOND_LIMIT = 1800;

const { readJson, getJson, postJson, putJson } = httpClient;

const createAccount = async (): Promise<string> =>
  authClient.registerAndSignIn(buildTestUser(`week-${randomUUID()}`));

const readWeek = async (cookie: string, date = 'current'): Promise<Week> => {
  const response = await getJson(`/api/v1/diary-weeks/${date}`, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

  return readJson<Week>(response);
};

const setLimit = async (cookie: string, calories: number): Promise<void> => {
  const response = await putJson('/api/v1/daily-limit', { calories }, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
};

const recordFood = async (cookie: string, food: Food): Promise<void> => {
  const response = await postJson('/api/v1/diary-entries', food, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Created);
};

const getDetails = ({ entryCount, calories, dailyLimit }: Day) => ({
  entryCount,
  calories,
  dailyLimit,
});

const setLimitsInTheMiddle = async (cookie: string): Promise<void> => {
  setNow(WEDNESDAY_MOMENT);
  await setLimit(cookie, FIRST_LIMIT);
  setNow(FRIDAY_MOMENT);
  await setLimit(cookie, SECOND_LIMIT);
};

const getOpenDateList = ({ dayList }: Week): string[] =>
  dayList.filter(({ isOpen }) => isOpen).map(({ date }) => date);

beforeAll(async () => {
  await startDatabase();
  await startApiWithoutTimer(MONDAY_MOMENT);
}, BOOT_TIMEOUT_MS);

afterAll(stopDatabase);

beforeEach(() => {
  setNow(FRIDAY_MOMENT);
});

describe('a week of the diary', () => {
  it.each([
    { moment: MONDAY_MOMENT, today: MONDAY, openCount: 1 },
    { moment: FRIDAY_MOMENT, today: FRIDAY, openCount: 5 },
    { moment: SUNDAY_MOMENT, today: SUNDAY, openCount: 7 },
  ])('runs from Monday to Sunday when today is $today', async ({ moment, today, openCount }) => {
    const cookie = await createAccount();
    setNow(moment);
    const week = await readWeek(cookie);

    expect(week.todayDate).toBe(today);
    expect(week.dayList.map(({ date }) => date)).toEqual(DATE_LIST);
    expect(week.dayList.filter(({ isToday }) => isToday).map(({ date }) => date)).toEqual([today]);
    expect(getOpenDateList(week)).toEqual(DATE_LIST.slice(0, openCount));
  });

  it('has the totals and the limits of its days, also after a change in the middle', async () => {
    const cookie = await createAccount();
    await setLimitsInTheMiddle(cookie);
    await recordFood(cookie, { date: TUESDAY, calories: 0 });
    await recordFood(cookie, { date: THURSDAY, calories: 1900 });
    await recordFood(cookie, { date: THURSDAY, calories: 101 });
    await recordFood(cookie, { date: FRIDAY, calories: 1800 });

    const { dayList } = await readWeek(cookie);

    expect(dayList.map(getDetails)).toEqual([
      { entryCount: 0, calories: 0, dailyLimit: null },
      { entryCount: 1, calories: 0, dailyLimit: null },
      { entryCount: 0, calories: 0, dailyLimit: FIRST_LIMIT },
      { entryCount: 2, calories: 2001, dailyLimit: FIRST_LIMIT },
      { entryCount: 1, calories: 1800, dailyLimit: SECOND_LIMIT },
      { entryCount: 0, calories: 0, dailyLimit: SECOND_LIMIT },
      { entryCount: 0, calories: 0, dailyLimit: SECOND_LIMIT },
    ]);
  });

  it('has the same total and limit as the page of each day', async () => {
    const cookie = await createAccount();
    setNow(WEDNESDAY_MOMENT);
    await setLimit(cookie, FIRST_LIMIT);
    await recordFood(cookie, { date: MONDAY, calories: 700 });
    await recordFood(cookie, { date: WEDNESDAY, calories: 2100 });
    setNow(FRIDAY_MOMENT);
    const week = await readWeek(cookie);
    const dayList = await Promise.all(
      getOpenDateList(week).map(async (date) =>
        readJson<Day>(await getJson(`/api/v1/diary-days/${date}`, cookie)),
      ),
    );

    for (const [index, { calories, dailyLimit }] of dayList.entries()) {
      expect(week.dayList[index]).toMatchObject({ calories, dailyLimit });
    }
  });

  it.each([MONDAY, WEDNESDAY, SUNDAY])('is found by its day %s', async (date) => {
    const { dayList } = await readWeek(await createAccount(), date);

    expect(dayList[0]?.date).toBe(MONDAY);
  });

  it('has a limit that was set before it', async () => {
    const cookie = await createAccount();
    await setLimit(cookie, FIRST_LIMIT);
    setNow('2027-01-05T10:00:00Z');

    const { dayList } = await readWeek(cookie);
    expect(dayList.every(({ dailyLimit }) => dailyLimit === FIRST_LIMIT)).toBe(true);
  });

  it('closes the days before the first day of the diary', async () => {
    const week = await readWeek(await createAccount(), '1999-12-27');

    expect(getOpenDateList(week)).toEqual(['2000-01-01', '2000-01-02']);
  });

  it.each(['1999-12-26', '2027-01-04', '9999-12-31', '2026-02-30', 'tomorrow'])(
    'refuses the week of %s',
    async (date) => {
      const response = await getJson(`/api/v1/diary-weeks/${date}`, await createAccount());

      expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
      expect(await readJson(response)).toMatchObject({ code: ErrorCode.ValidationError });
    },
  );

  it('belongs to one person', async () => {
    const [cookie, otherCookie] = [await createAccount(), await createAccount()];
    await setLimit(cookie, FIRST_LIMIT);
    await recordFood(cookie, { date: FRIDAY, calories: 500 });

    const { dayList } = await readWeek(otherCookie);
    expect(dayList.every((day) => day.entryCount === 0 && day.dailyLimit === null)).toBe(true);
  });

  it('answers 401 without a session', async () => {
    const response = await getJson('/api/v1/diary-weeks/current');

    expect(response.status).toBe(HTTP_STATUS_CODE.Unauthorized);
  });
});
