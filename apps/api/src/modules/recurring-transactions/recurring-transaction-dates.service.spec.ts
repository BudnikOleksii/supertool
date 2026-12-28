import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RECURRING_TRANSACTION_STATUS } from '@supertool/config/src/api-limits/recurring-transaction';

import type {
  CreateRecurringTransactionInput,
  LockedRule,
  RecurringTransactionValues,
  StoredRecurringTransaction,
} from './recurring-transactions.repository';

import { ENV } from '../../app/env.schema';
import { AnalyticsCacheService } from '../analytics/analytics-cache.service';
import { RecurringTransactionDatesService } from './recurring-transaction-dates.service';
import { RecurringTransactionsRepository } from './recurring-transactions.repository';

const KYIV = 'Europe/Kyiv';
const NEW_YORK = 'America/New_York';
const USER_ID = 'user-1';
const RULE_ID = 'rule-1';
const NOW = new Date('2027-01-05T10:00:00Z');
const TODAY = '2027-01-05';
const TOMORROW = '2027-01-06';
const YESTERDAY = '2027-01-04';
const DATE_INDEX = 1;

const buildRule = (change: Partial<LockedRule> = {}): LockedRule => ({
  id: RULE_ID,
  userId: USER_ID,
  categoryId: 'category-1',
  type: 'expense',
  amount: '987.65',
  currency: 'UAH',
  note: '',
  startDate: '2027-01-01',
  interval: 'day',
  step: 1,
  endDate: null,
  lastCreatedDate: '2027-01-04',
  createdAt: new Date('2026-12-28T10:00:00Z'),
  isPaused: false,
  status: RECURRING_TRANSACTION_STATUS.active,
  ...change,
});

const buildInput = (startDate: string): CreateRecurringTransactionInput => ({
  userId: USER_ID,
  categoryId: 'category-1',
  type: 'expense',
  amount: '987.65',
  currency: 'UAH',
  note: '',
  startDate,
  interval: 'month',
  step: 1,
  endDate: null,
  createdAt: NOW,
});

const buildStoredRule = (input: CreateRecurringTransactionInput): StoredRecurringTransaction => {
  const { userId: _userId, ...rule } = input;

  return {
    ...rule,
    id: RULE_ID,
    categoryName: 'Rent',
    categoryParentName: null,
    lastCreatedDate: null,
    isPaused: false,
    status: RECURRING_TRANSACTION_STATUS.active,
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
  };
};

const repository = {
  findScheduleList: vi.fn(),
  runInTransaction: vi.fn(),
  create: vi.fn(),
  findOneByUserIdAndId: vi.fn(),
  findOneForUpdate: vi.fn(),
  insertTransactions: vi.fn(),
  updateLastCreatedDate: vi.fn(),
  findManyForUpdate: vi.fn(),
  update: vi.fn(),
  pause: vi.fn(),
  resume: vi.fn(),
  deleteMany: vi.fn(),
};
const analyticsCache = { invalidateUser: vi.fn() };

const buildValues = (
  change: Partial<RecurringTransactionValues> = {},
): RecurringTransactionValues => ({
  categoryId: 'category-2',
  type: 'income',
  amount: '1.00',
  currency: 'USD',
  note: 'changed',
  startDate: '2027-01-01',
  interval: 'day',
  step: 1,
  endDate: null,
  ...change,
});

const createService = async (timeZone = KYIV): Promise<RecurringTransactionDatesService> => {
  const moduleRef = await Test.createTestingModule({
    providers: [
      RecurringTransactionDatesService,
      { provide: RecurringTransactionsRepository, useValue: repository },
      { provide: AnalyticsCacheService, useValue: analyticsCache },
      { provide: ENV, useValue: { APP_TIME_ZONE: timeZone } },
    ],
  }).compile();

  return moduleRef.get(RecurringTransactionDatesService);
};

const storeOnCreate = (input: CreateRecurringTransactionInput): StoredRecurringTransaction => {
  const storedRule = buildStoredRule(input);
  repository.create.mockResolvedValue(RULE_ID);
  repository.findOneByUserIdAndId.mockResolvedValue(storedRule);
  repository.findOneForUpdate.mockResolvedValue(
    buildRule({ ...input, id: RULE_ID, lastCreatedDate: null }),
  );

  return storedRule;
};

const recordEvents = (): string[] => {
  const eventList: string[] = [];
  repository.runInTransaction.mockImplementation(
    async (callback: (bound: typeof repository) => Promise<unknown>) =>
      callback(repository).finally(() => eventList.push('end of the database transaction')),
  );
  analyticsCache.invalidateUser.mockImplementation((userId: string) => eventList.push(userId));

  return eventList;
};

const storeOnUpdate = (lockedRule: LockedRule): StoredRecurringTransaction => {
  const storedRule = buildStoredRule(buildInput(TODAY));
  repository.findManyForUpdate.mockResolvedValue([lockedRule]);
  repository.findOneByUserIdAndId.mockResolvedValue(storedRule);

  return storedRule;
};

const recordWrites = (): string[] => {
  const writeList: string[] = [];
  repository.insertTransactions.mockImplementation(async ({ id }: LockedRule) => {
    writeList.push(`insert ${id}`);
  });
  repository.update.mockImplementation(async () => {
    writeList.push('update');
  });
  repository.updateLastCreatedDate.mockImplementation(async (_id: string, date: string) => {
    writeList.push(`last created ${date}`);
  });
  repository.pause.mockImplementation(async () => {
    writeList.push('pause');
  });
  repository.resume.mockImplementation(async () => {
    writeList.push('resume');
  });
  repository.findOneByUserIdAndId.mockImplementation(async () => {
    writeList.push('read');

    return buildStoredRule(buildInput(TODAY));
  });
  repository.deleteMany.mockImplementation(async (_userId: string, idList: string[]) => {
    writeList.push(`delete ${idList.join(',')}`);
  });

  return writeList;
};

beforeEach(() => {
  vi.resetAllMocks();
  repository.runInTransaction.mockImplementation(
    async (callback: (bound: typeof repository) => Promise<unknown>) => callback(repository),
  );
});

describe('RecurringTransactionDatesService.findNextDate', () => {
  it.each([
    ['today when nothing is created yet', { lastCreatedDate: null }, TODAY],
    ['today when an earlier date is the last created one', {}, TODAY],
    ['the day after the created one', { lastCreatedDate: TODAY }, TOMORROW],
    ['nothing after the end date', { lastCreatedDate: TODAY, endDate: TODAY }, null],
    ['nothing for a paused rule', { isPaused: true }, null],
  ])('gives %s', async (_name, change, expectedDate) => {
    const service = await createService();

    expect(service.findNextDate(buildRule(change), NOW)).toBe(expectedDate);
  });

  it.each([
    [KYIV, '2027-01-01'],
    [NEW_YORK, '2026-12-31'],
  ])('takes today from the time zone %s', async (timeZone, expectedDate) => {
    const service = await createService(timeZone);
    const rule = buildRule({ startDate: '2026-01-01', lastCreatedDate: null });

    expect(service.findNextDate(rule, new Date('2026-12-31T22:30:00Z'))).toBe(expectedDate);
  });
});

describe('RecurringTransactionDatesService.findDueRuleList', () => {
  it('gives only the rules that have a date to create', async () => {
    const service = await createService();
    const dueRule = buildRule();
    repository.findScheduleList.mockResolvedValue([
      buildRule({ id: 'done', lastCreatedDate: TODAY }),
      dueRule,
      buildRule({ id: 'paused', isPaused: true }),
      buildRule({ id: 'later', startDate: TOMORROW, lastCreatedDate: null }),
    ]);

    expect(await service.findDueRuleList(NOW)).toEqual([dueRule]);
  });

  it.each([
    ['2026-12-31T21:59:59Z', 0],
    ['2026-12-31T22:00:00Z', 1],
  ])('has a day due from its first moment in the time zone: %s', async (moment, ruleCount) => {
    const service = await createService();
    repository.findScheduleList.mockResolvedValue([buildRule({ lastCreatedDate: null })]);

    expect(await service.findDueRuleList(new Date(moment))).toHaveLength(ruleCount);
  });
});

describe('RecurringTransactionDatesService.createDueTransactions', () => {
  it.each([
    [KYIV, ['2027-01-04', TODAY]],
    [NEW_YORK, ['2027-01-03', '2027-01-04', TODAY]],
  ])('counts from the day on which the rule was stored in %s', async (timeZone, dateList) => {
    const service = await createService(timeZone);
    const rule = buildRule({
      startDate: '2020-01-01',
      lastCreatedDate: null,
      createdAt: new Date('2027-01-03T22:30:00Z'),
    });
    repository.findOneForUpdate.mockResolvedValue(rule);

    await service.createDueTransactions(rule, NOW);

    expect(repository.insertTransactions.mock.calls).toEqual([[rule, dateList]]);
  });

  it('takes the dates and the values from the rule that was read with the lock', async () => {
    const service = await createService();
    const lockedRule = buildRule({ amount: '1.00', lastCreatedDate: '2027-01-03' });
    repository.findOneForUpdate.mockResolvedValue(lockedRule);

    await service.createDueTransactions(buildRule({ lastCreatedDate: null }), NOW);

    expect(repository.findOneForUpdate).toHaveBeenCalledWith(RULE_ID, TODAY);
    expect(repository.insertTransactions.mock.calls).toEqual([[lockedRule, ['2027-01-04', TODAY]]]);
    expect(repository.updateLastCreatedDate.mock.calls).toEqual([[RULE_ID, TODAY]]);
  });

  it.each([
    ['is gone', null],
    ['was done by another process', buildRule({ lastCreatedDate: TODAY })],
    ['was paused after the check found it', buildRule({ isPaused: true })],
  ])('creates nothing when the rule %s', async (_name, lockedRule) => {
    const service = await createService();
    repository.findOneForUpdate.mockResolvedValue(lockedRule);

    await service.createDueTransactions(buildRule(), NOW);

    expect(repository.insertTransactions).not.toHaveBeenCalled();
    expect(repository.updateLastCreatedDate).not.toHaveBeenCalled();
    expect(analyticsCache.invalidateUser).toHaveBeenCalledWith(USER_ID);
  });

  it('drops the numbers of the user after the database transaction', async () => {
    const service = await createService();
    const eventList = recordEvents();
    repository.findOneForUpdate.mockResolvedValue(buildRule());

    await service.createDueTransactions(buildRule(), NOW);

    expect(eventList).toEqual(['end of the database transaction', USER_ID]);
  });

  it('passes a failure on and drops the numbers of the user all the same', async () => {
    const service = await createService();
    const eventList = recordEvents();
    const refusal = new Error('refused');
    repository.findOneForUpdate.mockResolvedValue(buildRule());
    repository.insertTransactions.mockRejectedValue(refusal);

    await expect(service.createDueTransactions(buildRule(), NOW)).rejects.toBe(refusal);

    expect(repository.updateLastCreatedDate).not.toHaveBeenCalled();
    expect(eventList).toEqual(['end of the database transaction', USER_ID]);
  });
});

describe('RecurringTransactionDatesService.createRule', () => {
  it('creates the transaction of today, then drops the numbers of the user', async () => {
    const service = await createService();
    const eventList = recordEvents();
    const input = buildInput(TODAY);
    const storedRule = storeOnCreate(input);

    expect(await service.createRule(input)).toBe(storedRule);
    expect(repository.create.mock.calls).toEqual([[input]]);
    expect(repository.insertTransactions.mock.calls).toEqual([[expect.any(Object), [TODAY]]]);
    expect(eventList).toEqual(['end of the database transaction', USER_ID]);
  });

  it('keeps the numbers of the user when no date is due', async () => {
    const service = await createService();
    const input = buildInput(TOMORROW);
    const storedRule = storeOnCreate(input);

    expect(await service.createRule(input)).toBe(storedRule);
    expect(repository.insertTransactions).not.toHaveBeenCalled();
    expect(analyticsCache.invalidateUser).not.toHaveBeenCalled();
  });
});

describe('RecurringTransactionDatesService.changeRule', () => {
  const change = { userId: USER_ID, ruleId: RULE_ID, values: buildValues(), now: NOW };

  it('creates the due dates with the locked values, then stores the new ones', async () => {
    const service = await createService();
    const lockedRule = buildRule({ lastCreatedDate: '2027-01-03' });
    storeOnUpdate(lockedRule);
    const writeList = recordWrites();

    await service.changeRule(change);

    expect(repository.findManyForUpdate.mock.calls).toEqual([[USER_ID, [RULE_ID], TODAY]]);
    expect(repository.insertTransactions.mock.calls).toEqual([[lockedRule, [YESTERDAY, TODAY]]]);
    expect(repository.update.mock.calls).toEqual([
      [
        {
          id: RULE_ID,
          userId: USER_ID,
          values: change.values,
          lastCreatedDate: TODAY,
          updatedAt: NOW,
        },
      ],
    ]);
    expect(writeList).toEqual([`insert ${RULE_ID}`, `last created ${TODAY}`, 'update', 'read']);
  });

  it('drops the numbers of the user when only the old values had a due date', async () => {
    const service = await createService();
    const eventList = recordEvents();
    const lockedRule = buildRule();
    storeOnUpdate(lockedRule);

    await service.changeRule(change);

    expect(repository.insertTransactions.mock.calls).toEqual([[lockedRule, [TODAY]]]);
    expect(eventList).toEqual(['end of the database transaction', USER_ID]);
  });

  it.each([
    ['none', null, YESTERDAY],
    ['an older one', '2026-12-28', YESTERDAY],
    ['today', TODAY, TODAY],
    ['a later one', TOMORROW, TOMORROW],
  ])(
    'closes the dates before today when the last one is %s',
    async (_name, lastCreatedDate, expectedDate) => {
      const service = await createService();
      storeOnUpdate(buildRule({ startDate: '2028-01-01', lastCreatedDate }));
      const values = buildValues({ startDate: '2028-01-01' });

      await service.changeRule({ ...change, values });

      expect(repository.update).toHaveBeenCalledWith(
        expect.objectContaining({ lastCreatedDate: expectedDate }),
      );
      expect(repository.insertTransactions).not.toHaveBeenCalled();
    },
  );

  it.each([
    [KYIV, '2026-12-31'],
    [NEW_YORK, '2026-12-30'],
  ])('takes yesterday from the time zone %s', async (timeZone, yesterday) => {
    const service = await createService(timeZone);
    storeOnUpdate(buildRule({ startDate: '2028-01-01', lastCreatedDate: null }));

    await service.changeRule({
      ...change,
      values: buildValues({ startDate: '2028-01-01' }),
      now: new Date('2026-12-31T22:30:00Z'),
    });

    expect(repository.update).toHaveBeenCalledWith(
      expect.objectContaining({ lastCreatedDate: yesterday }),
    );
  });

  it('creates only today with the new values', async () => {
    const service = await createService();
    const eventList = recordEvents();
    const storedRule = storeOnUpdate(buildRule({ startDate: '2028-01-01', lastCreatedDate: null }));

    expect(await service.changeRule(change)).toBe(storedRule);

    expect(repository.insertTransactions.mock.calls).toEqual([
      [expect.objectContaining({ ...change.values, id: RULE_ID, userId: USER_ID }), [TODAY]],
    ]);
    expect(repository.updateLastCreatedDate.mock.calls).toEqual([[RULE_ID, TODAY]]);
    expect(eventList).toEqual(['end of the database transaction', USER_ID]);
  });

  it('does not create today again, and keeps the numbers of the user', async () => {
    const service = await createService();
    storeOnUpdate(buildRule({ lastCreatedDate: TODAY }));

    await service.changeRule(change);

    expect(repository.insertTransactions).not.toHaveBeenCalled();
    expect(analyticsCache.invalidateUser).not.toHaveBeenCalled();
  });

  it('creates nothing for a paused rule', async () => {
    const service = await createService();
    storeOnUpdate(buildRule({ isPaused: true, lastCreatedDate: '2027-01-01' }));

    await service.changeRule(change);

    expect(repository.update).toHaveBeenCalledOnce();
    expect(repository.insertTransactions).not.toHaveBeenCalled();
    expect(repository.updateLastCreatedDate).not.toHaveBeenCalled();
    expect(analyticsCache.invalidateUser).not.toHaveBeenCalled();
  });

  it('gives null and writes nothing when the rule is not found', async () => {
    const service = await createService();
    repository.findManyForUpdate.mockResolvedValue([]);

    expect(await service.changeRule(change)).toBeNull();
    expect(repository.insertTransactions).not.toHaveBeenCalled();
    expect(repository.update).not.toHaveBeenCalled();
    expect(analyticsCache.invalidateUser).not.toHaveBeenCalled();
  });
});

describe('RecurringTransactionDatesService.deleteRules', () => {
  const deletion = { userId: USER_ID, idList: ['b', 'unknown', 'a'], now: NOW };

  it('creates the due dates of every found rule before the delete', async () => {
    const service = await createService();
    const eventList = recordEvents();
    const writeList = recordWrites();
    repository.findManyForUpdate.mockResolvedValue([
      buildRule({ id: 'a' }),
      buildRule({ id: 'b', lastCreatedDate: '2027-01-03' }),
    ]);

    expect(await service.deleteRules(deletion)).toEqual(['a', 'b']);

    expect(repository.findManyForUpdate.mock.calls).toEqual([[USER_ID, deletion.idList, TODAY]]);
    expect(repository.insertTransactions.mock.calls.map((call) => call[DATE_INDEX])).toEqual([
      [TODAY],
      [YESTERDAY, TODAY],
    ]);
    expect(writeList).toEqual([
      'insert a',
      `last created ${TODAY}`,
      'insert b',
      `last created ${TODAY}`,
      'delete a,b',
    ]);
    expect(repository.deleteMany.mock.calls).toEqual([[USER_ID, ['a', 'b']]]);
    expect(eventList).toEqual(['end of the database transaction', USER_ID]);
  });

  it.each([
    ['first', YESTERDAY, TODAY],
    ['last', TODAY, YESTERDAY],
  ])(
    'drops the numbers of the user when only the %s rule has a due date',
    async (_name, firstDate, lastDate) => {
      const service = await createService();
      const eventList = recordEvents();
      repository.findManyForUpdate.mockResolvedValue([
        buildRule({ id: 'a', lastCreatedDate: firstDate }),
        buildRule({ id: 'b', lastCreatedDate: lastDate }),
      ]);

      await service.deleteRules(deletion);

      expect(repository.insertTransactions).toHaveBeenCalledOnce();
      expect(eventList).toEqual(['end of the database transaction', USER_ID]);
    },
  );

  it('keeps the numbers of the user when no date was due', async () => {
    const service = await createService();
    repository.findManyForUpdate.mockResolvedValue([buildRule({ lastCreatedDate: TODAY })]);

    expect(await service.deleteRules(deletion)).toEqual([RULE_ID]);
    expect(analyticsCache.invalidateUser).not.toHaveBeenCalled();
  });

  it('deletes a paused rule without a transaction', async () => {
    const service = await createService();
    repository.findManyForUpdate.mockResolvedValue([buildRule({ isPaused: true })]);

    expect(await service.deleteRules(deletion)).toEqual([RULE_ID]);
    expect(repository.deleteMany).toHaveBeenCalledOnce();
    expect(repository.insertTransactions).not.toHaveBeenCalled();
  });

  it('deletes nothing when no rule is found', async () => {
    const service = await createService();
    repository.findManyForUpdate.mockResolvedValue([]);

    expect(await service.deleteRules(deletion)).toEqual([]);
    expect(repository.deleteMany).not.toHaveBeenCalled();
  });

  it('passes a failure on and deletes nothing', async () => {
    const service = await createService();
    const refusal = new Error('refused');
    repository.findManyForUpdate.mockResolvedValue([buildRule()]);
    repository.insertTransactions.mockRejectedValue(refusal);

    await expect(service.deleteRules(deletion)).rejects.toBe(refusal);

    expect(repository.deleteMany).not.toHaveBeenCalled();
    expect(analyticsCache.invalidateUser).not.toHaveBeenCalled();
  });
});

describe('RecurringTransactionDatesService.pauseRule', () => {
  const input = { userId: USER_ID, ruleId: RULE_ID, now: NOW };

  it('creates the due dates, then stores the pause and reads the rule again', async () => {
    const service = await createService();
    const writeList = recordWrites();
    const lockedRule = buildRule({ lastCreatedDate: '2027-01-03' });
    repository.findManyForUpdate.mockResolvedValue([lockedRule]);

    expect(await service.pauseRule(input)).toEqual({
      outcome: 'done',
      rule: buildStoredRule(buildInput(TODAY)),
    });

    expect(repository.findManyForUpdate.mock.calls).toEqual([[USER_ID, [RULE_ID], TODAY]]);
    expect(repository.insertTransactions.mock.calls).toEqual([[lockedRule, [YESTERDAY, TODAY]]]);
    expect(repository.pause.mock.calls).toEqual([[RULE_ID, NOW]]);
    expect(writeList).toEqual([
      `insert ${RULE_ID}`,
      `last created ${TODAY}`,
      'read',
      'pause',
      'read',
    ]);
  });

  it('drops the numbers of the user after the due dates', async () => {
    const service = await createService();
    const eventList = recordEvents();
    storeOnUpdate(buildRule());

    await service.pauseRule(input);

    expect(eventList).toEqual(['end of the database transaction', USER_ID]);
  });

  it('stores the pause and keeps the numbers of the user when no date was due', async () => {
    const service = await createService();
    storeOnUpdate(buildRule({ lastCreatedDate: TODAY }));

    await service.pauseRule(input);

    expect(repository.insertTransactions).not.toHaveBeenCalled();
    expect(repository.pause).toHaveBeenCalledOnce();
    expect(analyticsCache.invalidateUser).not.toHaveBeenCalled();
  });

  it('does not store the pause when the last date was created now', async () => {
    const service = await createService();
    const eventList = recordEvents();
    const storedRule = {
      ...storeOnUpdate(buildRule({ endDate: TODAY })),
      status: RECURRING_TRANSACTION_STATUS.finished,
    };
    repository.findOneByUserIdAndId.mockResolvedValue(storedRule);

    expect(await service.pauseRule(input)).toEqual({ outcome: 'done', rule: storedRule });
    expect(repository.insertTransactions).toHaveBeenCalledOnce();
    expect(repository.pause).not.toHaveBeenCalled();
    expect(eventList).toEqual(['end of the database transaction', USER_ID]);
  });

  it('passes a failure on and does not store the pause', async () => {
    const service = await createService();
    const refusal = new Error('refused');
    storeOnUpdate(buildRule());
    repository.insertTransactions.mockRejectedValue(refusal);

    await expect(service.pauseRule(input)).rejects.toBe(refusal);
    expect(repository.pause).not.toHaveBeenCalled();
  });
});

describe('RecurringTransactionDatesService.resumeRule', () => {
  const input = { userId: USER_ID, ruleId: RULE_ID, now: NOW };
  const paused = { isPaused: true, status: RECURRING_TRANSACTION_STATUS.paused };

  it.each([
    ['none', null, YESTERDAY],
    ['an older one', '2026-12-28', YESTERDAY],
    ['today', TODAY, TODAY],
    ['a later one', TOMORROW, TOMORROW],
  ])(
    'closes the dates before today when the last one is %s',
    async (_name, lastCreatedDate, expectedDate) => {
      const service = await createService();
      const storedRule = storeOnUpdate(
        buildRule({ ...paused, startDate: '2028-01-01', lastCreatedDate }),
      );

      expect(await service.resumeRule(input)).toEqual({ outcome: 'done', rule: storedRule });
      expect(repository.resume.mock.calls).toEqual([
        [{ id: RULE_ID, lastCreatedDate: expectedDate, updatedAt: NOW }],
      ]);
      expect(repository.insertTransactions).not.toHaveBeenCalled();
      expect(analyticsCache.invalidateUser).not.toHaveBeenCalled();
    },
  );

  it('creates only today after the pause is taken away', async () => {
    const service = await createService();
    const eventList = recordEvents();
    const writeList = recordWrites();
    repository.findManyForUpdate.mockResolvedValue([
      buildRule({ ...paused, lastCreatedDate: '2026-12-28' }),
    ]);

    await service.resumeRule(input);

    expect(repository.insertTransactions.mock.calls).toEqual([[expect.any(Object), [TODAY]]]);
    expect(writeList).toEqual(['resume', `insert ${RULE_ID}`, `last created ${TODAY}`, 'read']);
    expect(eventList).toEqual(['end of the database transaction', USER_ID]);
  });

  it('does not create today again', async () => {
    const service = await createService();
    storeOnUpdate(buildRule({ ...paused, lastCreatedDate: TODAY }));

    await service.resumeRule(input);

    expect(repository.resume).toHaveBeenCalledOnce();
    expect(repository.insertTransactions).not.toHaveBeenCalled();
  });

  it('passes a failure on', async () => {
    const service = await createService();
    const refusal = new Error('refused');
    storeOnUpdate(buildRule(paused));
    repository.insertTransactions.mockRejectedValue(refusal);

    await expect(service.resumeRule(input)).rejects.toBe(refusal);
  });
});

describe('RecurringTransactionDatesService, a pause or a resume that changes nothing', () => {
  const input = { userId: USER_ID, ruleId: RULE_ID, now: NOW };
  const { active, paused, finished } = RECURRING_TRANSACTION_STATUS;

  it.each([
    {
      method: 'pauseRule',
      name: 'a paused rule',
      change: { isPaused: true, status: paused },
      outcome: 'done',
    },
    {
      method: 'pauseRule',
      name: 'a finished rule',
      change: { status: finished },
      outcome: 'finished',
    },
    { method: 'pauseRule', name: 'an unknown rule', change: null, outcome: 'not-found' },
    {
      method: 'resumeRule',
      name: 'an active rule',
      change: { status: active },
      outcome: 'done',
    },
    {
      method: 'resumeRule',
      name: 'a finished rule',
      change: { isPaused: true, status: finished },
      outcome: 'finished',
    },
    { method: 'resumeRule', name: 'an unknown rule', change: null, outcome: 'not-found' },
  ] as const)('$method writes nothing for $name', async ({ method, change, outcome }) => {
    const service = await createService();
    storeOnUpdate(buildRule());
    repository.findManyForUpdate.mockResolvedValue(change ? [buildRule(change)] : []);

    expect(await service[method](input)).toMatchObject({ outcome });
    expect(repository.insertTransactions).not.toHaveBeenCalled();
    expect(repository.updateLastCreatedDate).not.toHaveBeenCalled();
    expect(repository.pause).not.toHaveBeenCalled();
    expect(repository.resume).not.toHaveBeenCalled();
    expect(analyticsCache.invalidateUser).not.toHaveBeenCalled();
  });
});
