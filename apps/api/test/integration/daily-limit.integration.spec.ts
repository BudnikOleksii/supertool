import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { buildTestUser } from '../helpers/auth-client.js';
import {
  authClient,
  httpClient,
  requirePool,
  setMoment,
  startApiWithoutTimer,
  startDatabase,
  stopDatabase,
} from '../helpers/fixed-date-api.js';
import { BOOT_TIMEOUT_MS } from '../helpers/postgres-container.js';

interface Day {
  calories: number;
  dailyLimit: number | null;
}

const LIMIT_PATH = '/api/v1/daily-limit';
const DAY_1 = '2026-12-29';
const DAY_2 = '2026-12-30';
const DAY_3 = '2026-12-31';
const DAY_BEFORE = '2026-12-28';
const LATER_DAY = '2027-01-05';
const FIRST_LIMIT = 2000;
const SECOND_LIMIT = 1800;
const CONCURRENT_LIMIT_LIST = Array.from({ length: 5 }, (_item, index) => FIRST_LIMIT + index);
const WRONG_BODY_LIST = [
  { calories: 0 },
  { calories: -1 },
  { calories: 10_001 },
  { calories: 1.5 },
  { calories: '2000' },
  { calories: null },
  {},
];
const LARGEST_LIMIT = 10_000;
const MOMENT_OF_DAY_1 = '2026-12-28T22:30:00Z';
const MOMENT_OF_DAY_3 = '2026-12-31T10:00:00Z';

const { readJson, getJson, postJson, putJson } = httpClient;

const createAccount = async (): Promise<string> =>
  authClient.registerAndSignIn(buildTestUser(`limit-${randomUUID()}`));

const setLimit = async (cookie: string, calories: number): Promise<unknown> => {
  const response = await putJson(LIMIT_PATH, { calories }, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

  return readJson(response);
};

const readDay = async (cookie: string, date: string): Promise<Day> => {
  const response = await getJson(`/api/v1/diary-days/${date}`, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

  return readJson<Day>(response);
};

const readLimitList = async (cookie: string, dateList: string[]): Promise<(number | null)[]> => {
  const dayList = await Promise.all(dateList.map(async (date) => readDay(cookie, date)));

  return dayList.map(({ dailyLimit }) => dailyLimit);
};

beforeAll(async () => {
  await startDatabase();
  await startApiWithoutTimer(MOMENT_OF_DAY_1);
}, BOOT_TIMEOUT_MS);

afterAll(stopDatabase);

beforeEach(() => {
  setMoment(MOMENT_OF_DAY_1);
});

describe('daily limit', () => {
  it('starts today in the time zone of the API, and leaves the days before it alone', async () => {
    const cookie = await createAccount();
    expect(await readLimitList(cookie, [DAY_BEFORE, DAY_1])).toEqual([null, null]);

    expect(await setLimit(cookie, FIRST_LIMIT)).toEqual({
      calories: FIRST_LIMIT,
      startDate: DAY_1,
    });

    expect(await readLimitList(cookie, [DAY_BEFORE, DAY_1, 'today'])).toEqual([
      null,
      FIRST_LIMIT,
      FIRST_LIMIT,
    ]);
  });

  it('keeps the old limit on the days before a change', async () => {
    const cookie = await createAccount();
    await setLimit(cookie, FIRST_LIMIT);
    setMoment(MOMENT_OF_DAY_3);
    await setLimit(cookie, SECOND_LIMIT);

    expect(await readLimitList(cookie, [DAY_BEFORE, DAY_1, DAY_2, DAY_3])).toEqual([
      null,
      FIRST_LIMIT,
      FIRST_LIMIT,
      SECOND_LIMIT,
    ]);
    setMoment('2027-01-05T10:00:00Z');
    expect(await readLimitList(cookie, [DAY_2, DAY_3, LATER_DAY])).toEqual([
      FIRST_LIMIT,
      SECOND_LIMIT,
      SECOND_LIMIT,
    ]);
  });

  it('compares a past day with its own limit, also after food is added to it', async () => {
    const cookie = await createAccount();
    await setLimit(cookie, FIRST_LIMIT);
    setMoment(MOMENT_OF_DAY_3);
    await setLimit(cookie, SECOND_LIMIT);
    await postJson('/api/v1/diary-entries', { date: DAY_1, calories: 1900 }, cookie);

    expect(await readDay(cookie, DAY_1)).toMatchObject({ calories: 1900, dailyLimit: FIRST_LIMIT });
  });

  it('is replaced by a second one on the same day', async () => {
    const cookie = await createAccount();
    await setLimit(cookie, FIRST_LIMIT);
    await setLimit(cookie, SECOND_LIMIT);

    expect(await readLimitList(cookie, [DAY_1])).toEqual([SECOND_LIMIT]);
  });

  it('is stored once by requests at the same moment', async () => {
    const cookie = await createAccount();
    await Promise.all(CONCURRENT_LIMIT_LIST.map(async (calories) => setLimit(cookie, calories)));

    const [stored] = await readLimitList(cookie, [DAY_1]);
    const { id } = await readJson<{ id: string }>(await getJson('/api/v1/users/me', cookie));
    const { rows } = await requirePool().query(
      'SELECT calories FROM daily_calorie_limits WHERE user_id = $1',
      [id],
    );

    expect(rows).toEqual([{ calories: stored }]);
  });

  it('belongs to one person', async () => {
    const [cookie, otherCookie] = [await createAccount(), await createAccount()];
    await setLimit(cookie, FIRST_LIMIT);

    expect(await readLimitList(otherCookie, [DAY_1])).toEqual([null]);
  });

  it.each(WRONG_BODY_LIST)('refuses %o and keeps the old limit', async (body) => {
    const cookie = await createAccount();
    await setLimit(cookie, LARGEST_LIMIT);
    const response = await putJson(LIMIT_PATH, body, cookie);

    expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
    expect(await readJson(response)).toMatchObject({ code: ErrorCode.ValidationError });
    expect(await readLimitList(cookie, [DAY_1])).toEqual([LARGEST_LIMIT]);
  });

  it('accepts the smallest limit', async () => {
    expect(await setLimit(await createAccount(), 1)).toMatchObject({ calories: 1 });
  });

  it('answers 401 without a session', async () => {
    const response = await putJson(LIMIT_PATH, { calories: 2000 });

    expect(response.status).toBe(HTTP_STATUS_CODE.Unauthorized);
  });
});
