import { Inject, Injectable } from '@nestjs/common';
import { aliasedTable, and, eq, isNull, ne, sql } from 'drizzle-orm';

import type { DatabaseExecutor } from '../../database/database.types';
import type { TransactionType } from '../../database/schemas/enums';
import type { CategoryResponseDto } from './dtos/category-response.dto';
import type { DefaultCategoriesResponseDto } from './dtos/default-categories-response.dto';
import type { MonthlyLimitDto } from './dtos/monthly-limit.dto';

import { checkIsCategoryLinkRefused } from '../../database/check-is-category-link-refused';
import { checkIsCategoryNameTaken } from '../../database/check-is-category-name-taken';
import { DRIZZLE } from '../../database/database.constants';
import { generateId } from '../../database/generate-id';
import { recurringTransactions } from '../../database/schemas/recurring-transactions';
import { transactionCategories } from '../../database/schemas/transaction-categories';
import { transactions } from '../../database/schemas/transactions';
import { CategoryNameTakenError } from '../../shared/errors/category-name-taken-error';
import { DEFAULT_CATEGORY_CATALOG } from './transaction-categories.constants';

const CATEGORY_RESPONSE_COLUMNS = {
  id: transactionCategories.id,
  name: transactionCategories.name,
  type: transactionCategories.type,
  parentId: transactionCategories.parentId,
  monthlyLimitAmount: transactionCategories.monthlyLimitAmount,
  monthlyLimitCurrency: transactionCategories.monthlyLimitCurrency,
  createdAt: transactionCategories.createdAt,
  updatedAt: transactionCategories.updatedAt,
};

const childCategory = aliasedTable(transactionCategories, 'child_category');

const EXISTS_LIMIT = 1;
const ANCESTRY_MAX_DEPTH = 100;
const DELETE_MAX_RUN_COUNT = 5;

const CATEGORY_CONFLICT_TARGET = [
  transactionCategories.userId,
  transactionCategories.name,
  transactionCategories.type,
  transactionCategories.parentId,
];

const getCategoryKey = (name: string, type: TransactionType): string => `${name}::${type}`;

interface MonthlyLimitColumns {
  monthlyLimitAmount: string | null;
  monthlyLimitCurrency: string | null;
}

interface CategoryRow extends MonthlyLimitColumns {
  id: string;
  name: string;
  type: TransactionType;
  parentId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface CreateCategoryData {
  userId: string;
  name: string;
  type: TransactionType;
  parentId: string | null;
  monthlyLimit: MonthlyLimitDto | null;
}

interface UpdateCategoryParams {
  id: string;
  userId: string;
  data: { name?: string; parentId?: string | null; monthlyLimit?: MonthlyLimitDto | null };
}

interface DuplicateCheckParams {
  userId: string;
  name: string;
  type: TransactionType;
  parentId: string | null;
  excludeId?: string | undefined;
}

interface AncestryParams {
  categoryId: string;
  potentialAncestorId: string;
  userId: string;
}

interface ReassignTransactionsParams {
  fromCategoryId: string;
  toCategoryId: string;
  userId: string;
}

interface ReassignChildrenParams {
  fromParentId: string;
  toParentId: string | null;
  userId: string;
}

const toMonthlyLimitDto = ({
  monthlyLimitAmount: amount,
  monthlyLimitCurrency: currency,
}: MonthlyLimitColumns): MonthlyLimitDto | null =>
  amount === null || currency === null ? null : { amount, currency };

const toMonthlyLimitColumns = (monthlyLimit: MonthlyLimitDto | null): MonthlyLimitColumns => ({
  monthlyLimitAmount: monthlyLimit?.amount ?? null,
  monthlyLimitCurrency: monthlyLimit?.currency ?? null,
});

const toResponseDto = (row: CategoryRow): CategoryResponseDto => ({
  id: row.id,
  name: row.name,
  type: row.type,
  parentId: row.parentId,
  monthlyLimit: toMonthlyLimitDto(row),
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

@Injectable()
export class TransactionCategoriesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: DatabaseExecutor) {}

  async runInTransaction<T>(
    callback: (repository: TransactionCategoriesRepository) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction(async (tx) => callback(new TransactionCategoriesRepository(tx)));
  }

  async runDeleteTransaction<T>(
    callback: (repository: TransactionCategoriesRepository) => Promise<T>,
  ): Promise<T> {
    return this.runDeleteWithRunsLeft(callback, DELETE_MAX_RUN_COUNT);
  }

  private async runDeleteWithRunsLeft<T>(
    callback: (repository: TransactionCategoriesRepository) => Promise<T>,
    runsLeft: number,
  ): Promise<T> {
    try {
      return await this.runInTransaction(callback);
    } catch (error) {
      if (runsLeft <= 1 || !checkIsCategoryLinkRefused(error)) {
        throw error;
      }
    }

    return this.runDeleteWithRunsLeft(callback, runsLeft - 1);
  }

  async createDefaults(userId: string): Promise<DefaultCategoriesResponseDto> {
    return this.db.transaction(async (tx) => {
      const parentRowList = DEFAULT_CATEGORY_CATALOG.map((category) => ({
        id: generateId(),
        userId,
        name: category.name,
        type: category.type,
        parentId: null,
      }));

      const insertedParentList = await tx
        .insert(transactionCategories)
        .values(parentRowList)
        .onConflictDoNothing({ target: CATEGORY_CONFLICT_TARGET })
        .returning({ id: transactionCategories.id });

      const parentIdByKey = await this.selectTopLevelIdByKey(userId, tx);

      const childRowList = DEFAULT_CATEGORY_CATALOG.flatMap((category) =>
        category.childList.map((childName) => ({
          id: generateId(),
          userId,
          name: childName,
          type: category.type,
          parentId: parentIdByKey.get(getCategoryKey(category.name, category.type)) ?? null,
        })),
      ).filter((row) => row.parentId !== null);

      const insertedChildList = childRowList.length
        ? await tx
            .insert(transactionCategories)
            .values(childRowList)
            .onConflictDoNothing({ target: CATEGORY_CONFLICT_TARGET })
            .returning({ id: transactionCategories.id })
        : [];

      return {
        topLevelCreated: insertedParentList.length,
        childrenCreated: insertedChildList.length,
      };
    });
  }

  private async selectTopLevelIdByKey(
    userId: string,
    executor: DatabaseExecutor,
  ): Promise<Map<string, string>> {
    const rowList = await executor
      .select({
        id: transactionCategories.id,
        name: transactionCategories.name,
        type: transactionCategories.type,
      })
      .from(transactionCategories)
      .where(and(eq(transactionCategories.userId, userId), isNull(transactionCategories.parentId)));

    return new Map(rowList.map((row) => [getCategoryKey(row.name, row.type), row.id]));
  }

  async findAllByUserId(userId: string): Promise<CategoryResponseDto[]> {
    const rowList = await this.db
      .select(CATEGORY_RESPONSE_COLUMNS)
      .from(transactionCategories)
      .where(eq(transactionCategories.userId, userId))
      .orderBy(transactionCategories.name);

    return rowList.map(toResponseDto);
  }

  async findByIdScoped(id: string, userId: string): Promise<CategoryResponseDto | undefined> {
    const [row] = await this.db
      .select(CATEGORY_RESPONSE_COLUMNS)
      .from(transactionCategories)
      .where(and(eq(transactionCategories.id, id), eq(transactionCategories.userId, userId)))
      .limit(EXISTS_LIMIT);

    return row ? toResponseDto(row) : undefined;
  }

  async lockByIdScoped(id: string, userId: string): Promise<CategoryResponseDto | undefined> {
    const [row] = await this.db
      .select(CATEGORY_RESPONSE_COLUMNS)
      .from(transactionCategories)
      .where(and(eq(transactionCategories.id, id), eq(transactionCategories.userId, userId)))
      .for('no key update');

    return row ? toResponseDto(row) : undefined;
  }

  async existsByNameTypeAndParent(params: DuplicateCheckParams): Promise<boolean> {
    const conditionList = [
      eq(transactionCategories.userId, params.userId),
      eq(transactionCategories.name, params.name),
      eq(transactionCategories.type, params.type),
      params.parentId === null
        ? isNull(transactionCategories.parentId)
        : eq(transactionCategories.parentId, params.parentId),
    ];

    if (params.excludeId !== undefined) {
      conditionList.push(ne(transactionCategories.id, params.excludeId));
    }

    const [row] = await this.db
      .select({ id: transactionCategories.id })
      .from(transactionCategories)
      .where(and(...conditionList))
      .limit(EXISTS_LIMIT);

    return row !== undefined;
  }

  async create(data: CreateCategoryData): Promise<CategoryResponseDto> {
    const [row] = await this.db
      .insert(transactionCategories)
      .values({
        id: generateId(),
        userId: data.userId,
        name: data.name,
        type: data.type,
        parentId: data.parentId,
        ...toMonthlyLimitColumns(data.monthlyLimit),
      })
      .returning(CATEGORY_RESPONSE_COLUMNS);

    if (!row) {
      throw new Error('Category insert returned no row');
    }

    return toResponseDto(row);
  }

  async update(params: UpdateCategoryParams): Promise<CategoryResponseDto | undefined> {
    const updateValues: Partial<typeof transactionCategories.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (params.data.name !== undefined) {
      updateValues.name = params.data.name;
    }

    if (params.data.parentId !== undefined) {
      updateValues.parentId = params.data.parentId;
    }

    if (params.data.monthlyLimit !== undefined) {
      Object.assign(updateValues, toMonthlyLimitColumns(params.data.monthlyLimit));
    }

    const [row] = await this.db
      .update(transactionCategories)
      .set(updateValues)
      .where(
        and(
          eq(transactionCategories.id, params.id),
          eq(transactionCategories.userId, params.userId),
        ),
      )
      .returning(CATEGORY_RESPONSE_COLUMNS);

    return row ? toResponseDto(row) : undefined;
  }

  async isDescendantOf(params: AncestryParams): Promise<boolean> {
    const result = await this.db.execute<{ found: boolean }>(sql`
      WITH RECURSIVE ancestors AS (
        SELECT id, parent_id, 1 AS depth
        FROM transaction_categories
        WHERE id = ${params.categoryId} AND user_id = ${params.userId}
        UNION ALL
        SELECT tc.id, tc.parent_id, a.depth + 1
        FROM transaction_categories tc
        INNER JOIN ancestors a ON tc.id = a.parent_id
        WHERE tc.user_id = ${params.userId} AND a.depth < ${ANCESTRY_MAX_DEPTH}
      )
      SELECT EXISTS (
        SELECT 1 FROM ancestors WHERE id = ${params.potentialAncestorId}
      ) AS found
    `);

    return result.rows[0]?.found === true;
  }

  async hasTransactions(categoryId: string, userId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: transactions.id })
      .from(transactions)
      .where(and(eq(transactions.categoryId, categoryId), eq(transactions.userId, userId)))
      .limit(EXISTS_LIMIT);

    return row !== undefined;
  }

  async hasRecurringTransactions(categoryId: string, userId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: recurringTransactions.id })
      .from(recurringTransactions)
      .where(
        and(
          eq(recurringTransactions.categoryId, categoryId),
          eq(recurringTransactions.userId, userId),
        ),
      )
      .limit(EXISTS_LIMIT);

    return row !== undefined;
  }

  async hasChildren(categoryId: string, userId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: transactionCategories.id })
      .from(transactionCategories)
      .where(
        and(
          eq(transactionCategories.parentId, categoryId),
          eq(transactionCategories.userId, userId),
        ),
      )
      .limit(EXISTS_LIMIT);

    return row !== undefined;
  }

  async hasGrandchildren(categoryId: string, userId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: transactionCategories.id })
      .from(transactionCategories)
      .innerJoin(
        childCategory,
        and(
          eq(transactionCategories.parentId, childCategory.id),
          eq(transactionCategories.userId, childCategory.userId),
        ),
      )
      .where(and(eq(childCategory.parentId, categoryId), eq(childCategory.userId, userId)))
      .limit(EXISTS_LIMIT);

    return row !== undefined;
  }

  async reassignTransactions(params: ReassignTransactionsParams): Promise<void> {
    await this.db
      .update(transactions)
      .set({ categoryId: params.toCategoryId, updatedAt: new Date() })
      .where(
        and(
          eq(transactions.categoryId, params.fromCategoryId),
          eq(transactions.userId, params.userId),
        ),
      );
  }

  async reassignRecurringTransactions(params: ReassignTransactionsParams): Promise<void> {
    await this.db
      .update(recurringTransactions)
      .set({ categoryId: params.toCategoryId, updatedAt: new Date() })
      .where(
        and(
          eq(recurringTransactions.categoryId, params.fromCategoryId),
          eq(recurringTransactions.userId, params.userId),
        ),
      );
  }

  async reassignChildren(params: ReassignChildrenParams): Promise<void> {
    try {
      await this.db
        .update(transactionCategories)
        .set({ parentId: params.toParentId, updatedAt: new Date() })
        .where(
          and(
            eq(transactionCategories.parentId, params.fromParentId),
            eq(transactionCategories.userId, params.userId),
          ),
        );
    } catch (error) {
      throw checkIsCategoryNameTaken(error) ? new CategoryNameTakenError({ cause: error }) : error;
    }
  }

  async deleteScoped(id: string, userId: string): Promise<void> {
    await this.db
      .delete(transactionCategories)
      .where(and(eq(transactionCategories.id, id), eq(transactionCategories.userId, userId)));
  }
}
