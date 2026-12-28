import type { SQL } from 'drizzle-orm';

import { Inject, Injectable } from '@nestjs/common';
import { aliasedTable, and, eq } from 'drizzle-orm';

import type { Database } from '../../database/database.types';
import type { RecurrenceInterval, TransactionType } from '../../database/schemas/enums';
import type { RecurringTransactionResponseDto } from './dtos/recurring-transaction-response.dto';

import { DRIZZLE } from '../../database/database.constants';
import { generateId } from '../../database/generate-id';
import { recurringTransactions } from '../../database/schemas/recurring-transactions';
import { transactionCategories } from '../../database/schemas/transaction-categories';

export type StoredRecurringTransaction = Omit<RecurringTransactionResponseDto, 'nextDate'>;

interface RecurringTransactionRow extends Omit<
  StoredRecurringTransaction,
  'categoryName' | 'createdAt' | 'updatedAt'
> {
  categoryName: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface CreateRecurringTransactionInput {
  userId: string;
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
  createdAt: recurringTransactions.createdAt,
  updatedAt: recurringTransactions.updatedAt,
};

const mapRowToStoredRule = (row: RecurringTransactionRow): StoredRecurringTransaction => ({
  ...row,
  categoryName: row.categoryName ?? '',
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

@Injectable()
export class RecurringTransactionsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async findAllByUserId(userId: string): Promise<StoredRecurringTransaction[]> {
    return this.findJoined(eq(recurringTransactions.userId, userId));
  }

  async findOneByUserIdAndId(
    userId: string,
    id: string,
  ): Promise<StoredRecurringTransaction | null> {
    const [rule] = await this.findJoined(
      and(eq(recurringTransactions.userId, userId), eq(recurringTransactions.id, id)),
    );

    return rule ?? null;
  }

  async create(input: CreateRecurringTransactionInput): Promise<StoredRecurringTransaction> {
    const id = generateId();

    await this.db.insert(recurringTransactions).values({ ...input, id });

    const created = await this.findOneByUserIdAndId(input.userId, id);

    if (!created) {
      throw new Error('Created recurring transaction could not be loaded');
    }

    return created;
  }

  private async findJoined(condition: SQL | undefined): Promise<StoredRecurringTransaction[]> {
    const rowList = await this.db
      .select(RECURRING_TRANSACTION_COLUMNS)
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
