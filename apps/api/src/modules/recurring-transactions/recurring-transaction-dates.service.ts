import { Inject, Injectable } from '@nestjs/common';

import { RECURRING_TRANSACTION_STATUS } from '@supertool/config/src/api-limits/recurring-transaction';
import type { RecurringTransactionStatus } from '@supertool/config/src/api-limits/recurring-transaction';
import { addCalendarDays } from '@supertool/core/src/primitives/date/add-calendar-days';

import type { Env } from '../../app/env.schema';
import type { RecurrenceRule } from './find-next-recurring-date';
import type {
  CreateRecurringTransactionInput,
  LockedRule,
  RecurringTransactionValues,
  RuleSchedule,
  StoredRecurringTransaction,
} from './recurring-transactions.repository';

import { ENV } from '../../app/env.schema';
import { getDateInTimeZone } from '../../shared/dates/get-date-in-time-zone';
import { AnalyticsCacheService } from '../analytics/analytics-cache.service';
import { findDueDateList } from './find-due-date-list';
import { findNextRecurringDate } from './find-next-recurring-date';
import { RecurringTransactionsRepository } from './recurring-transactions.repository';

interface RuleProgress extends RecurrenceRule {
  lastCreatedDate: string | null;
  isPaused: boolean;
}

interface StoreDueTransactionsInput {
  repository: RecurringTransactionsRepository;
  rule: LockedRule;
  now: Date;
}

interface StoreDueTransactionsOfListInput {
  repository: RecurringTransactionsRepository;
  ruleList: LockedRule[];
  now: Date;
}

interface ChangeRuleInput {
  userId: string;
  ruleId: string;
  values: RecurringTransactionValues;
  now: Date;
}

interface DeleteRulesInput {
  userId: string;
  idList: string[];
  now: Date;
}

interface RuleAtMoment {
  userId: string;
  ruleId: string;
  now: Date;
}

interface SwitchRuleOptions extends RuleAtMoment {
  fromStatus: RecurringTransactionStatus;
  storeSwitch: (input: StoreDueTransactionsInput) => Promise<boolean>;
}

export type SwitchRuleResult =
  | { outcome: 'done'; rule: StoredRecurringTransaction }
  | { outcome: 'finished' }
  | { outcome: 'not-found' };

const LAST_INDEX = -1;
const PREVIOUS_DAY = -1;

@Injectable()
export class RecurringTransactionDatesService {
  constructor(
    @Inject(RecurringTransactionsRepository)
    private readonly repository: RecurringTransactionsRepository,
    @Inject(AnalyticsCacheService) private readonly analyticsCache: AnalyticsCacheService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  findNextDate({ lastCreatedDate, isPaused, ...rule }: RuleProgress, now: Date): string | null {
    if (isPaused) {
      return null;
    }

    const today = this.getDate(now);
    const firstOpenDate = lastCreatedDate === null ? today : addCalendarDays(lastCreatedDate, 1);

    return findNextRecurringDate({
      ...rule,
      fromDate: firstOpenDate > today ? firstOpenDate : today,
    });
  }

  async findDueRuleList(now: Date): Promise<RuleSchedule[]> {
    const ruleList = await this.repository.findScheduleList();

    return ruleList.filter((rule) => this.findDueDateListOfRule(rule, now).length > 0);
  }

  async createDueTransactions(rule: RuleSchedule, now: Date): Promise<void> {
    try {
      await this.repository.runInTransaction(async (repository) =>
        this.storeDueTransactionsOfId(repository, rule.id, now),
      );
    } finally {
      this.analyticsCache.invalidateUser(rule.userId);
    }
  }

  async createRule(input: CreateRecurringTransactionInput): Promise<StoredRecurringTransaction> {
    const { createdRule, hasNewTransaction } = await this.repository.runInTransaction(
      async (repository) => {
        const ruleId = await repository.create(input);
        const newDate = await this.storeDueTransactionsOfId(repository, ruleId, input.createdAt);

        return {
          createdRule: await this.readRule(repository, {
            userId: input.userId,
            ruleId,
            now: input.createdAt,
          }),
          hasNewTransaction: newDate !== null,
        };
      },
    );

    if (hasNewTransaction) {
      this.analyticsCache.invalidateUser(input.userId);
    }

    return createdRule;
  }

  async changeRule({
    userId,
    ruleId,
    values,
    now,
  }: ChangeRuleInput): Promise<StoredRecurringTransaction | null> {
    const { changedRule, hasNewTransaction } = await this.repository.runInTransaction(
      async (repository) => {
        const [rule] = await repository.findManyForUpdate(userId, [ruleId], this.getDate(now));

        if (!rule) {
          return { changedRule: null, hasNewTransaction: false };
        }

        const dueDate = await this.storeDueTransactions({ repository, rule, now });
        const closedDate = this.getClosedDate(dueDate ?? rule.lastCreatedDate, now);
        await repository.update({
          id: ruleId,
          userId,
          values,
          lastCreatedDate: closedDate,
          updatedAt: now,
        });
        const newDate = await this.storeDueTransactions({
          repository,
          rule: { ...rule, ...values, lastCreatedDate: closedDate },
          now,
        });

        return {
          changedRule: await this.readRule(repository, { userId, ruleId, now }),
          hasNewTransaction: dueDate !== null || newDate !== null,
        };
      },
    );

    if (hasNewTransaction) {
      this.analyticsCache.invalidateUser(userId);
    }

    return changedRule;
  }

  async pauseRule(input: RuleAtMoment): Promise<SwitchRuleResult> {
    return this.switchRule({
      ...input,
      fromStatus: RECURRING_TRANSACTION_STATUS.active,
      storeSwitch: async (switchInput) => this.storePause(switchInput),
    });
  }

  async resumeRule(input: RuleAtMoment): Promise<SwitchRuleResult> {
    return this.switchRule({
      ...input,
      fromStatus: RECURRING_TRANSACTION_STATUS.paused,
      storeSwitch: async (switchInput) => this.storeResume(switchInput),
    });
  }

  async deleteRules({ userId, idList, now }: DeleteRulesInput): Promise<string[]> {
    const { deletedIdList, hasNewTransaction } = await this.repository.runInTransaction(
      async (repository) => {
        const ruleList = await repository.findManyForUpdate(userId, idList, this.getDate(now));
        const foundIdList = ruleList.map(({ id }) => id);

        if (foundIdList.length === 0) {
          return { deletedIdList: foundIdList, hasNewTransaction: false };
        }

        const hasDueTransaction = await this.storeDueTransactionsOfList({
          repository,
          ruleList,
          now,
        });
        await repository.deleteMany(userId, foundIdList);

        return { deletedIdList: foundIdList, hasNewTransaction: hasDueTransaction };
      },
    );

    if (hasNewTransaction) {
      this.analyticsCache.invalidateUser(userId);
    }

    return deletedIdList;
  }

  getDate(moment: Date): string {
    return getDateInTimeZone({ now: moment, timeZone: this.env.APP_TIME_ZONE });
  }

  private async switchRule({
    fromStatus,
    storeSwitch,
    ...input
  }: SwitchRuleOptions): Promise<SwitchRuleResult> {
    const { userId, ruleId, now } = input;
    const { result, hasNewTransaction } = await this.repository.runInTransaction(
      async (repository): Promise<{ result: SwitchRuleResult; hasNewTransaction: boolean }> => {
        const [rule] = await repository.findManyForUpdate(userId, [ruleId], this.getDate(now));

        if (!rule) {
          return { result: { outcome: 'not-found' }, hasNewTransaction: false };
        }

        if (rule.status === RECURRING_TRANSACTION_STATUS.finished) {
          return { result: { outcome: 'finished' }, hasNewTransaction: false };
        }

        const hasCreatedTransaction =
          rule.status === fromStatus && (await storeSwitch({ repository, rule, now }));

        return {
          result: { outcome: 'done', rule: await this.readRule(repository, input) },
          hasNewTransaction: hasCreatedTransaction,
        };
      },
    );

    if (hasNewTransaction) {
      this.analyticsCache.invalidateUser(userId);
    }

    return result;
  }

  private async storePause({ repository, rule, now }: StoreDueTransactionsInput): Promise<boolean> {
    const dueDate = await this.storeDueTransactions({ repository, rule, now });
    const { status } = await this.readRule(repository, {
      userId: rule.userId,
      ruleId: rule.id,
      now,
    });

    if (status !== RECURRING_TRANSACTION_STATUS.finished) {
      await repository.pause(rule.id, now);
    }

    return dueDate !== null;
  }

  private async storeResume({
    repository,
    rule,
    now,
  }: StoreDueTransactionsInput): Promise<boolean> {
    const lastCreatedDate = this.getClosedDate(rule.lastCreatedDate, now);
    await repository.resume({ id: rule.id, lastCreatedDate, updatedAt: now });
    const newDate = await this.storeDueTransactions({
      repository,
      rule: { ...rule, isPaused: false, lastCreatedDate },
      now,
    });

    return newDate !== null;
  }

  private async readRule(
    repository: RecurringTransactionsRepository,
    { userId, ruleId, now }: RuleAtMoment,
  ): Promise<StoredRecurringTransaction> {
    const rule = await repository.findOneByUserIdAndId(userId, ruleId, this.getDate(now));

    if (!rule) {
      throw new Error('Stored recurring transaction could not be loaded');
    }

    return rule;
  }

  private async storeDueTransactionsOfId(
    repository: RecurringTransactionsRepository,
    ruleId: string,
    now: Date,
  ): Promise<string | null> {
    const rule = await repository.findOneForUpdate(ruleId, this.getDate(now));

    return rule ? this.storeDueTransactions({ repository, rule, now }) : null;
  }

  private async storeDueTransactionsOfList({
    repository,
    ruleList,
    now,
  }: StoreDueTransactionsOfListInput): Promise<boolean> {
    return ruleList.reduce(async (previousRule, rule) => {
      const hasEarlierTransaction = await previousRule;
      const lastDate = await this.storeDueTransactions({ repository, rule, now });

      return hasEarlierTransaction || lastDate !== null;
    }, Promise.resolve(false));
  }

  private async storeDueTransactions({
    repository,
    rule,
    now,
  }: StoreDueTransactionsInput): Promise<string | null> {
    const dateList = this.findDueDateListOfRule(rule, now);
    const lastDate = dateList.at(LAST_INDEX);

    if (lastDate === undefined) {
      return null;
    }

    await repository.insertTransactions(rule, dateList);
    await repository.updateLastCreatedDate(rule.id, lastDate);

    return lastDate;
  }

  private getClosedDate(lastCreatedDate: string | null, now: Date): string {
    const yesterday = addCalendarDays(this.getDate(now), PREVIOUS_DAY);

    return lastCreatedDate !== null && lastCreatedDate > yesterday ? lastCreatedDate : yesterday;
  }

  private findDueDateListOfRule(rule: RuleSchedule, now: Date): string[] {
    if (rule.isPaused) {
      return [];
    }

    return findDueDateList({
      startDate: rule.startDate,
      interval: rule.interval,
      step: rule.step,
      endDate: rule.endDate,
      fromDate:
        rule.lastCreatedDate === null
          ? this.getDate(rule.createdAt)
          : addCalendarDays(rule.lastCreatedDate, 1),
      today: this.getDate(now),
    });
  }
}
