import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';

import { DEFAULT_PAGE_SIZE, FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { RECURRING_TRANSACTION_REFUSAL_REASON } from '@supertool/config/src/api-limits/recurring-transaction';
import type { RecurringTransactionRefusalReason } from '@supertool/config/src/api-limits/recurring-transaction';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import type { BulkDeleteResponseDto } from '../../shared/dtos/bulk-delete-response.dto';
import type { CreateRecurringTransactionDto } from './dtos/create-recurring-transaction.dto';
import type { FindRecurringTransactionsQueryDto } from './dtos/find-recurring-transactions-query.dto';
import type { RecurringTransactionListResponseDto } from './dtos/recurring-transaction-list-response.dto';
import type { RecurringTransactionResponseDto } from './dtos/recurring-transaction-response.dto';
import type { UpdateRecurringTransactionDto } from './dtos/update-recurring-transaction.dto';
import type { SwitchRuleResult } from './recurring-transaction-dates.service';
import type {
  RecurringTransactionValues,
  StoredRecurringTransaction,
} from './recurring-transactions.repository';

import { TransactionCategoriesService } from '../transaction-categories/transaction-categories.service';
import { RecurringTransactionDatesService } from './recurring-transaction-dates.service';
import { RecurringTransactionsRepository } from './recurring-transactions.repository';

const LEFT_FIRST = -1;
const RIGHT_FIRST = 1;

const compareText = (left: string, right: string): number => {
  if (left === right) {
    return 0;
  }

  return left < right ? LEFT_FIRST : RIGHT_FIRST;
};

const compareByNextDate = (
  left: RecurringTransactionResponseDto,
  right: RecurringTransactionResponseDto,
): number => {
  if (left.nextDate === right.nextDate) {
    return compareText(left.id, right.id);
  }

  if (left.nextDate === null) {
    return RIGHT_FIRST;
  }

  return right.nextDate === null ? LEFT_FIRST : compareText(left.nextDate, right.nextDate);
};

const buildRefusal = (
  reason: RecurringTransactionRefusalReason,
  message: string,
): UnprocessableEntityException =>
  new UnprocessableEntityException({
    code: ErrorCode.UnprocessableEntity,
    message,
    details: { reason },
  });

const buildNotFound = (): NotFoundException =>
  new NotFoundException({
    code: ErrorCode.NotFound,
    message: 'Recurring transaction not found',
  });

const buildFinishedConflict = (): ConflictException =>
  new ConflictException({
    code: ErrorCode.Conflict,
    message: 'The recurring transaction is finished',
  });

const prepareValues = (dto: CreateRecurringTransactionDto): RecurringTransactionValues => ({
  categoryId: dto.categoryId,
  type: dto.type,
  amount: dto.amount,
  currency: dto.currency,
  note: dto.note ?? '',
  startDate: dto.startDate,
  interval: dto.interval,
  step: dto.step,
  endDate: dto.endDate ?? null,
});

@Injectable()
export class RecurringTransactionsService {
  constructor(
    @Inject(RecurringTransactionsRepository)
    private readonly repository: RecurringTransactionsRepository,
    @Inject(TransactionCategoriesService)
    private readonly categoriesService: TransactionCategoriesService,
    @Inject(RecurringTransactionDatesService)
    private readonly datesService: RecurringTransactionDatesService,
  ) {}

  async findAll(
    userId: string,
    query: FindRecurringTransactionsQueryDto,
  ): Promise<RecurringTransactionListResponseDto> {
    const page = query.page ?? FIRST_PAGE;
    const limit = query.limit ?? DEFAULT_PAGE_SIZE;
    const now = new Date();
    const storedRuleList = await this.repository.findAllByUserId({
      userId,
      today: this.datesService.getDate(now),
      status: query.status,
    });
    const ruleList = storedRuleList
      .map((rule) => this.buildResponse(rule, now))
      .toSorted(compareByNextDate);
    const offset = (page - FIRST_PAGE) * limit;

    return {
      data: ruleList.slice(offset, offset + limit),
      meta: { page, limit, total: ruleList.length },
    };
  }

  async findOne(userId: string, id: string): Promise<RecurringTransactionResponseDto> {
    const now = new Date();
    const rule = await this.findStoredRule(userId, id, now);

    return this.buildResponse(rule, now);
  }

  async create(
    userId: string,
    dto: CreateRecurringTransactionDto,
  ): Promise<RecurringTransactionResponseDto> {
    const now = new Date();
    const values = prepareValues(dto);
    await this.requireMatchingCategory(userId, dto);

    if (
      this.datesService.findNextDate({ ...values, lastCreatedDate: null, isPaused: false }, now) ===
      null
    ) {
      throw buildRefusal(
        RECURRING_TRANSACTION_REFUSAL_REASON.noDateLeft,
        'The recurring transaction has no date from today on',
      );
    }

    const created = await this.datesService.createRule({ ...values, userId, createdAt: now });

    return this.buildResponse(created, now);
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateRecurringTransactionDto,
  ): Promise<RecurringTransactionResponseDto> {
    const now = new Date();
    await this.findStoredRule(userId, id, now);
    await this.requireMatchingCategory(userId, dto);
    const changed = await this.datesService.changeRule({
      userId,
      ruleId: id,
      values: prepareValues(dto),
      now,
    });

    if (!changed) {
      throw buildNotFound();
    }

    return this.buildResponse(changed, now);
  }

  async pause(userId: string, id: string): Promise<RecurringTransactionResponseDto> {
    const now = new Date();

    return this.buildSwitchResponse(
      await this.datesService.pauseRule({ userId, ruleId: id, now }),
      now,
    );
  }

  async resume(userId: string, id: string): Promise<RecurringTransactionResponseDto> {
    const now = new Date();

    return this.buildSwitchResponse(
      await this.datesService.resumeRule({ userId, ruleId: id, now }),
      now,
    );
  }

  async delete(userId: string, id: string): Promise<void> {
    const deletedIdList = await this.datesService.deleteRules({
      userId,
      idList: [id],
      now: new Date(),
    });

    if (deletedIdList.length === 0) {
      throw buildNotFound();
    }
  }

  async bulkDelete(userId: string, idList: string[]): Promise<BulkDeleteResponseDto> {
    const deletedIdList = await this.datesService.deleteRules({ userId, idList, now: new Date() });
    const deletedIdSet = new Set(deletedIdList);

    return {
      deletedCount: deletedIdList.length,
      failedList: idList
        .filter((id) => !deletedIdSet.has(id))
        .map((id) => ({ id, reason: ErrorCode.NotFound })),
    };
  }

  private async findStoredRule(
    userId: string,
    id: string,
    now: Date,
  ): Promise<StoredRecurringTransaction> {
    const rule = await this.repository.findOneByUserIdAndId(
      userId,
      id,
      this.datesService.getDate(now),
    );

    if (!rule) {
      throw buildNotFound();
    }

    return rule;
  }

  private async requireMatchingCategory(
    userId: string,
    { categoryId, type }: CreateRecurringTransactionDto,
  ): Promise<void> {
    const category = await this.categoriesService.findOne(userId, categoryId);

    if (category.type !== type) {
      throw buildRefusal(
        RECURRING_TRANSACTION_REFUSAL_REASON.categoryTypeMismatch,
        'Category type does not match recurring transaction type',
      );
    }
  }

  private buildSwitchResponse(
    result: SwitchRuleResult,
    now: Date,
  ): RecurringTransactionResponseDto {
    if (result.outcome === 'not-found') {
      throw buildNotFound();
    }

    if (result.outcome === 'finished') {
      throw buildFinishedConflict();
    }

    return this.buildResponse(result.rule, now);
  }

  private buildResponse(
    { lastCreatedDate, isPaused, ...rule }: StoredRecurringTransaction,
    now: Date,
  ): RecurringTransactionResponseDto {
    return {
      ...rule,
      nextDate: this.datesService.findNextDate({ ...rule, lastCreatedDate, isPaused }, now),
    };
  }
}
