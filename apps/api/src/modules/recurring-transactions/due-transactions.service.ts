import { Inject, Injectable } from '@nestjs/common';
import { Logger } from 'nestjs-pino';

import type { RuleSchedule } from './recurring-transactions.repository';

import { getLoggableError } from './get-loggable-error';
import { RecurringTransactionDatesService } from './recurring-transaction-dates.service';

interface CreateDueTransactionsInput {
  now: Date;
  signal: AbortSignal;
}

@Injectable()
export class DueTransactionsService {
  constructor(
    @Inject(RecurringTransactionDatesService)
    private readonly datesService: RecurringTransactionDatesService,
    @Inject(Logger) private readonly logger: Logger,
  ) {}

  async createDueTransactions({ now, signal }: CreateDueTransactionsInput): Promise<void> {
    const dueRuleList = await this.findDueRuleList(now);

    await dueRuleList.reduce(async (previousRule, rule) => {
      await previousRule;

      if (!signal.aborted) {
        await this.createTransactionsOfRule(rule, now);
      }
    }, Promise.resolve());
  }

  private async findDueRuleList(now: Date): Promise<RuleSchedule[]> {
    try {
      return await this.datesService.findDueRuleList(now);
    } catch (error) {
      this.logger.error(
        { err: getLoggableError(error) },
        'Recurring transactions could not be read',
      );

      return [];
    }
  }

  private async createTransactionsOfRule(rule: RuleSchedule, now: Date): Promise<void> {
    try {
      await this.datesService.createDueTransactions(rule, now);
    } catch (error) {
      this.logger.error(
        { ruleId: rule.id, err: getLoggableError(error) },
        'Due transactions of a recurring transaction could not be created',
      );
    }
  }
}
