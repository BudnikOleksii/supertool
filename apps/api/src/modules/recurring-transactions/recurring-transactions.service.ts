import {
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';

import { DEFAULT_PAGE_SIZE, FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { RECURRING_TRANSACTION_REFUSAL_REASON } from '@supertool/config/src/api-limits/recurring-transaction';
import type { RecurringTransactionRefusalReason } from '@supertool/config/src/api-limits/recurring-transaction';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import type { PaginationQueryDto } from '../../shared/dtos/pagination-query.dto';
import type { CreateRecurringTransactionDto } from './dtos/create-recurring-transaction.dto';
import type { RecurringTransactionListResponseDto } from './dtos/recurring-transaction-list-response.dto';
import type { RecurringTransactionResponseDto } from './dtos/recurring-transaction-response.dto';
import type { StoredRecurringTransaction } from './recurring-transactions.repository';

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
    query: PaginationQueryDto,
  ): Promise<RecurringTransactionListResponseDto> {
    const page = query.page ?? FIRST_PAGE;
    const limit = query.limit ?? DEFAULT_PAGE_SIZE;
    const now = new Date();
    const storedRuleList = await this.repository.findAllByUserId(userId);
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
    const rule = await this.repository.findOneByUserIdAndId(userId, id);

    if (!rule) {
      throw new NotFoundException({
        code: ErrorCode.NotFound,
        message: 'Recurring transaction not found',
      });
    }

    return this.buildResponse(rule, new Date());
  }

  async create(
    userId: string,
    dto: CreateRecurringTransactionDto,
  ): Promise<RecurringTransactionResponseDto> {
    const now = new Date();
    const endDate = dto.endDate ?? null;
    const category = await this.categoriesService.findOne(userId, dto.categoryId);

    if (category.type !== dto.type) {
      throw buildRefusal(
        RECURRING_TRANSACTION_REFUSAL_REASON.categoryTypeMismatch,
        'Category type does not match recurring transaction type',
      );
    }

    if (this.datesService.findNextDate({ ...dto, endDate, lastCreatedDate: null }, now) === null) {
      throw buildRefusal(
        RECURRING_TRANSACTION_REFUSAL_REASON.noDateLeft,
        'The recurring transaction has no date from today on',
      );
    }

    const created = await this.datesService.createRule({
      userId,
      categoryId: dto.categoryId,
      type: dto.type,
      amount: dto.amount,
      currency: dto.currency,
      note: dto.note ?? '',
      startDate: dto.startDate,
      interval: dto.interval,
      step: dto.step,
      endDate,
      createdAt: now,
    });

    return this.buildResponse(created, now);
  }

  private buildResponse(
    { lastCreatedDate, ...rule }: StoredRecurringTransaction,
    now: Date,
  ): RecurringTransactionResponseDto {
    return {
      ...rule,
      nextDate: this.datesService.findNextDate({ ...rule, lastCreatedDate }, now),
    };
  }
}
