import 'server-only';
import type {
  RecurringTransactionListResponseDto,
  RecurringTransactionResponseDto,
  RecurringTransactionStatus,
} from '@supertool/core/src/api-contract/types.gen';
import type { RecurringTransactionListQuery } from '@supertool/core/src/ports/backend-api';

import type { ManageRecurringTransactionInput } from '../../model/manage-recurring-transaction-input';

const TIMESTAMP = '2025-02-03T00:00:00.000Z';
const PAGE_SIZE = 50;
const FIRST_PAGE = 1;

export const RULE_ID = 'rule-1';

export const LIST_PATH = '/transactions/recurring';

export const REFRESHED_PATH_LIST = [[LIST_PATH], ['/transactions']];

export const buildRule = (
  id: string,
  status: RecurringTransactionStatus,
): RecurringTransactionResponseDto => ({
  id,
  type: 'expense',
  amount: '1234.50',
  currency: 'UAH',
  note: '',
  categoryId: 'category-1',
  categoryName: 'Rent',
  categoryParentName: null,
  startDate: '2025-02-03',
  interval: 'month',
  step: 1,
  endDate: null,
  nextDate: status === 'active' ? '2099-02-03' : null,
  status,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
});

export const buildRuleList = (
  count: number,
  status: RecurringTransactionStatus,
): RecurringTransactionResponseDto[] =>
  Array.from({ length: count }, (_rule, index) => buildRule(`${status}-${String(index)}`, status));

export const buildInput = (
  place: Pick<ManageRecurringTransactionInput, 'page' | 'status'>,
): ManageRecurringTransactionInput => ({ id: RULE_ID, locale: 'en', ...place });

export const prepareListAnswer =
  (ruleList: RecurringTransactionResponseDto[]) =>
  async ({
    page = FIRST_PAGE,
    limit = PAGE_SIZE,
    status,
  }: RecurringTransactionListQuery): Promise<RecurringTransactionListResponseDto> => {
    const matchList = ruleList.filter((rule) => status === undefined || rule.status === status);

    return {
      data: matchList.slice((page - FIRST_PAGE) * limit, page * limit),
      meta: { page, limit, total: matchList.length },
    };
  };

export const prepareRedirect = (query: Record<string, string>) => [
  [{ href: { pathname: LIST_PATH, query }, locale: 'en' }],
];
