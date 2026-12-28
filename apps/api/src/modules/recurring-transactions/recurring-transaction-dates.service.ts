import { Inject, Injectable } from '@nestjs/common';

import { addCalendarDays } from '@supertool/core/src/primitives/date/add-calendar-days';

import type { Env } from '../../app/env.schema';
import type { RecurrenceRule } from './find-next-recurring-date';
import type {
  CreateRecurringTransactionInput,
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
  ruleId: string;
  now: Date;
}

const LAST_INDEX = -1;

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
        this.storeDueTransactions({ repository, ruleId: rule.id, now }),
      );
    } finally {
      this.analyticsCache.invalidateUser(rule.userId);
    }
  }

  async createRule(input: CreateRecurringTransactionInput): Promise<StoredRecurringTransaction> {
    const created = await this.repository.runInTransaction(async (repository) => {
      const rule = await repository.create(input);
      const lastCreatedDate = await this.storeDueTransactions({
        repository,
        ruleId: rule.id,
        now: input.createdAt,
      });

      return { ...rule, lastCreatedDate };
    });

    if (created.lastCreatedDate !== null) {
      this.analyticsCache.invalidateUser(input.userId);
    }

    return created;
  }

  private async storeDueTransactions({
    repository,
    ruleId,
    now,
  }: StoreDueTransactionsInput): Promise<string | null> {
    const rule = await repository.findOneForUpdate(ruleId);
    const dateList = rule ? this.findDueDateListOfRule(rule, now) : [];
    const lastDate = dateList.at(LAST_INDEX);

    if (!rule || lastDate === undefined) {
      return null;
    }

    await repository.insertTransactions(rule, dateList);
    await repository.updateLastCreatedDate(ruleId, lastDate);

    return lastDate;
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
