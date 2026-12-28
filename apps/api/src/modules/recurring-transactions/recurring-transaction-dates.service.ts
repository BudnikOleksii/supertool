import { Inject, Injectable } from '@nestjs/common';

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
import { AnalyticsCacheService } from '../analytics/analytics-cache.service';
import { findDueDateList } from './find-due-date-list';
import { findNextRecurringDate } from './find-next-recurring-date';
import { getDateInTimeZone } from './get-date-in-time-zone';
import { RecurringTransactionsRepository } from './recurring-transactions.repository';

interface RuleProgress extends RecurrenceRule {
  lastCreatedDate: string | null;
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

  findNextDate({ lastCreatedDate, ...rule }: RuleProgress, now: Date): string | null {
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
    const created = await this.repository.runInTransaction(async (repository) => {
      const rule = await repository.create(input);
      const lastCreatedDate = await this.storeDueTransactionsOfId(
        repository,
        rule.id,
        input.createdAt,
      );

      return { ...rule, lastCreatedDate };
    });

    if (created.lastCreatedDate !== null) {
      this.analyticsCache.invalidateUser(input.userId);
    }

    return created;
  }

  async changeRule({
    userId,
    ruleId,
    values,
    now,
  }: ChangeRuleInput): Promise<StoredRecurringTransaction | null> {
    const { changedRule, hasNewTransaction } = await this.repository.runInTransaction(
      async (repository) => {
        const [rule] = await repository.findManyForUpdate(userId, [ruleId]);

        if (!rule) {
          return { changedRule: null, hasNewTransaction: false };
        }

        const dueDate = await this.storeDueTransactions({ repository, rule, now });
        const closedDate = this.getClosedDate(dueDate ?? rule.lastCreatedDate, now);
        const updatedRule = await repository.update({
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
          changedRule: { ...updatedRule, lastCreatedDate: newDate ?? closedDate },
          hasNewTransaction: dueDate !== null || newDate !== null,
        };
      },
    );

    if (hasNewTransaction) {
      this.analyticsCache.invalidateUser(userId);
    }

    return changedRule;
  }

  async deleteRules({ userId, idList, now }: DeleteRulesInput): Promise<string[]> {
    const { deletedIdList, hasNewTransaction } = await this.repository.runInTransaction(
      async (repository) => {
        const ruleList = await repository.findManyForUpdate(userId, idList);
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

  private async storeDueTransactionsOfId(
    repository: RecurringTransactionsRepository,
    ruleId: string,
    now: Date,
  ): Promise<string | null> {
    const rule = await repository.findOneForUpdate(ruleId);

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

  private getDate(moment: Date): string {
    return getDateInTimeZone({ now: moment, timeZone: this.env.APP_TIME_ZONE });
  }
}
