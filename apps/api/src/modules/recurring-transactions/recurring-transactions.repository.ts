import type { SQL } from 'drizzle-orm';

import { Inject, Injectable } from '@nestjs/common';
import { aliasedTable, and, eq, inArray, sql } from 'drizzle-orm';

import { RECURRING_TRANSACTION_STATUS } from '@supertool/config/src/api-limits/recurring-transaction';
import type { RecurringTransactionStatus } from '@supertool/config/src/api-limits/recurring-transaction';

import type { DatabaseExecutor } from '../../database/database.types';
import type { RecurrenceInterval, TransactionType } from '../../database/schemas/enums';
import type { RecurringTransactionResponseDto } from './dtos/recurring-transaction-response.dto';
import type { RecurrenceRule } from './find-next-recurring-date';

import { DRIZZLE } from '../../database/database.constants';
import { generateId } from '../../database/generate-id';
import { recurringTransactions } from '../../database/schemas/recurring-transactions';
import { transactionCategories } from '../../database/schemas/transaction-categories';
import { transactions } from '../../database/schemas/transactions';
import { findLastRecurringDate } from './find-next-recurring-date';

export interface StoredRecurringTransaction extends Omit<
  RecurringTransactionResponseDto,
  'nextDate'
> {
  lastCreatedDate: string | null;
  isPaused: boolean;
}

export interface RuleSchedule extends RecurrenceRule {
  id: string;
  userId: string;
  lastCreatedDate: string | null;
  isPaused: boolean;
  createdAt: Date;
}

export interface LockedRule extends RuleSchedule {
  status: RecurringTransactionStatus;
  categoryId: string;
  type: TransactionType;
  amount: string;
  currency: string;
  note: string;
}

interface RecurringTransactionRow extends Omit<
  StoredRecurringTransaction,
  'categoryName' | 'createdAt' | 'updatedAt'
> {
  categoryName: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface RecurringTransactionValues {
  categoryId: string;
  type: TransactionType;
  amount: string;
  currency: string;
  note: string;
  startDate: string;
  interval: RecurrenceInterval;
  step: number;
  endDate: string | null;
}

export interface CreateRecurringTransactionInput extends RecurringTransactionValues {
  userId: string;
  createdAt: Date;
}

interface UpdateRecurringTransactionInput {
  id: string;
  userId: string;
  values: RecurringTransactionValues;
  lastCreatedDate: string;
  updatedAt: Date;
}

interface ResumeRecurringTransactionInput {
  id: string;
  lastCreatedDate: string;
  updatedAt: Date;
}

interface FindAllByUserIdInput {
  userId: string;
  today: string;
  status?: RecurringTransactionStatus | undefined;
}

const parentCategory = aliasedTable(transactionCategories, 'parent_category');

const RECURRING_TRANSACTION_COLUMNS = {
  id: recurringTransactions.id,
  type: recurringTransactions.type,
  amount: recurringTransactions.amount,
  currency: recurringTransactions.currency,
  note: recurringTransactions.note,
  categoryId: recurringTransactions.categoryId,
  categoryName: transactionCategories.name,
  categoryParentName: parentCategory.name,
  startDate: recurringTransactions.startDate,
  interval: recurringTransactions.interval,
  step: recurringTransactions.step,
  endDate: recurringTransactions.endDate,
  lastCreatedDate: recurringTransactions.lastCreatedDate,
  isPaused: recurringTransactions.isPaused,
  createdAt: recurringTransactions.createdAt,
  updatedAt: recurringTransactions.updatedAt,
};

const SCHEDULE_COLUMNS = {
  id: recurringTransactions.id,
  userId: recurringTransactions.userId,
  startDate: recurringTransactions.startDate,
  interval: recurringTransactions.interval,
  step: recurringTransactions.step,
  endDate: recurringTransactions.endDate,
  lastCreatedDate: recurringTransactions.lastCreatedDate,
  isPaused: recurringTransactions.isPaused,
  createdAt: recurringTransactions.createdAt,
};

const LOCKED_RULE_COLUMNS = {
  ...SCHEDULE_COLUMNS,
  categoryId: recurringTransactions.categoryId,
  type: recurringTransactions.type,
  amount: recurringTransactions.amount,
  currency: recurringTransactions.currency,
  note: recurringTransactions.note,
};

const buildStatus = (today: string): SQL<RecurringTransactionStatus> => {
  const { lastDate, lastCreatedDate, isPaused } = recurringTransactions;

  return sql<RecurringTransactionStatus>`case
    when ${lastDate} <= ${lastCreatedDate} or (${isPaused} and ${lastDate} < ${today}::date)
      then ${RECURRING_TRANSACTION_STATUS.finished}
    when ${isPaused} then ${RECURRING_TRANSACTION_STATUS.paused}
    else ${RECURRING_TRANSACTION_STATUS.active}
  end`;
};

const mapRowToStoredRule = (row: RecurringTransactionRow): StoredRecurringTransaction => ({
  ...row,
  categoryName: row.categoryName ?? '',
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

@Injectable()
export class RecurringTransactionsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: DatabaseExecutor) {}

  async runInTransaction<T>(
    callback: (repository: RecurringTransactionsRepository) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction(async (tx) => callback(new RecurringTransactionsRepository(tx)));
  }

  async findScheduleList(): Promise<RuleSchedule[]> {
    return this.db
      .select(SCHEDULE_COLUMNS)
      .from(recurringTransactions)
      .orderBy(recurringTransactions.id);
  }

  async findOneForUpdate(id: string, today: string): Promise<LockedRule | null> {
    const [rule] = await this.db
      .select({ ...LOCKED_RULE_COLUMNS, status: buildStatus(today) })
      .from(recurringTransactions)
      .where(eq(recurringTransactions.id, id))
      .for('update');

    return rule ?? null;
  }

  async findManyForUpdate(userId: string, idList: string[], today: string): Promise<LockedRule[]> {
    return this.db
      .select({ ...LOCKED_RULE_COLUMNS, status: buildStatus(today) })
      .from(recurringTransactions)
      .where(
        and(eq(recurringTransactions.userId, userId), inArray(recurringTransactions.id, idList)),
      )
      .orderBy(recurringTransactions.id)
      .for('update');
  }

  async insertTransactions(rule: LockedRule, dateList: string[]): Promise<void> {
    await this.db.insert(transactions).values(
      dateList.map((date) => ({
        id: generateId(),
        userId: rule.userId,
        categoryId: rule.categoryId,
        type: rule.type,
        amount: rule.amount,
        currency: rule.currency,
        note: rule.note,
        date,
      })),
    );
  }

  async updateLastCreatedDate(id: string, lastCreatedDate: string): Promise<void> {
    await this.db
      .update(recurringTransactions)
      .set({ lastCreatedDate })
      .where(eq(recurringTransactions.id, id));
  }

  async pause(id: string, updatedAt: Date): Promise<void> {
    await this.db
      .update(recurringTransactions)
      .set({ isPaused: true, updatedAt })
      .where(eq(recurringTransactions.id, id));
  }

  async resume({ id, lastCreatedDate, updatedAt }: ResumeRecurringTransactionInput): Promise<void> {
    await this.db
      .update(recurringTransactions)
      .set({ isPaused: false, lastCreatedDate, updatedAt })
      .where(eq(recurringTransactions.id, id));
  }

  async findAllByUserId({
    userId,
    today,
    status,
  }: FindAllByUserIdInput): Promise<StoredRecurringTransaction[]> {
    const statusCondition = status === undefined ? undefined : eq(buildStatus(today), status);

    return this.findJoined(and(eq(recurringTransactions.userId, userId), statusCondition), today);
  }

  async findOneByUserIdAndId(
    userId: string,
    id: string,
    today: string,
  ): Promise<StoredRecurringTransaction | null> {
    const [rule] = await this.findJoined(
      and(eq(recurringTransactions.userId, userId), eq(recurringTransactions.id, id)),
      today,
    );

    return rule ?? null;
  }

  async create(input: CreateRecurringTransactionInput): Promise<string> {
    const id = generateId();

    await this.db.insert(recurringTransactions).values({
      ...input,
      id,
      lastDate: findLastRecurringDate(input),
      updatedAt: input.createdAt,
    });

    return id;
  }

  async update({
    id,
    userId,
    values,
    lastCreatedDate,
    updatedAt,
  }: UpdateRecurringTransactionInput): Promise<void> {
    await this.db
      .update(recurringTransactions)
      .set({ ...values, lastDate: findLastRecurringDate(values), lastCreatedDate, updatedAt })
      .where(and(eq(recurringTransactions.userId, userId), eq(recurringTransactions.id, id)));
  }

  async deleteMany(userId: string, idList: string[]): Promise<void> {
    await this.db
      .delete(recurringTransactions)
      .where(
        and(eq(recurringTransactions.userId, userId), inArray(recurringTransactions.id, idList)),
      );
  }

  private async findJoined(
    condition: SQL | undefined,
    today: string,
  ): Promise<StoredRecurringTransaction[]> {
    const rowList = await this.db
      .select({ ...RECURRING_TRANSACTION_COLUMNS, status: buildStatus(today) })
      .from(recurringTransactions)
      .leftJoin(
        transactionCategories,
        and(
          eq(recurringTransactions.userId, transactionCategories.userId),
          eq(recurringTransactions.categoryId, transactionCategories.id),
        ),
      )
      .leftJoin(
        parentCategory,
        and(
          eq(transactionCategories.parentId, parentCategory.id),
          eq(transactionCategories.userId, parentCategory.userId),
        ),
      )
      .where(condition);

    return rowList.map(mapRowToStoredRule);
  }
}
