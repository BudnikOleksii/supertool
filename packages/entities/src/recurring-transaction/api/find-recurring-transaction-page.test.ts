import { afterEach, describe, expect, it, vi } from 'vitest';

import type {
  RecurringTransactionResponseDto,
  RecurringTransactionStatus,
} from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { findRecurringTransactionPage } from './find-recurring-transaction-page';

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

const PAGE_SIZE = 50;
const FIRST_PAGE = 1;
const ACTIVE_RULE_COUNT = 119;
const TIMESTAMP = '2025-02-03T00:00:00.000Z';

const buildRule = (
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
  nextDate: null,
  status,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
});

const RULE_LIST = [
  buildRule('paused', 'paused'),
  ...Array.from({ length: ACTIVE_RULE_COUNT }, (_rule, index) =>
    buildRule(`rule-${String(index)}`, 'active'),
  ),
];

const findAll = vi.fn<RecurringTransactionsApi['findAll']>();
const API = createFakeBackendApi({ recurringTransactions: { findAll } }).recurringTransactions;

const answerWithRules = (): void => {
  findAll.mockImplementation(async ({ page = FIRST_PAGE, limit = PAGE_SIZE, status }) => {
    const matchList = RULE_LIST.filter((rule) => status === undefined || rule.status === status);

    return {
      data: matchList.slice((page - FIRST_PAGE) * limit, page * limit),
      meta: { page, limit, total: matchList.length },
    };
  });
};

const findPage = async (id: string, status?: RecurringTransactionStatus): Promise<number | null> =>
  findRecurringTransactionPage({ recurringTransactionsApi: API, id, status, locale: 'en' });

afterEach(() => {
  vi.resetAllMocks();
});

describe('findRecurringTransactionPage', () => {
  it.each([
    { name: 'the first page without a status', id: 'rule-48', status: undefined, page: 1 },
    { name: 'a later page without a status', id: 'rule-49', status: undefined, page: 2 },
    { name: 'the last page without a status', id: 'rule-118', status: undefined, page: 3 },
    { name: 'the first page with a status', id: 'rule-49', status: 'active', page: 1 },
    { name: 'a later page with a status', id: 'rule-50', status: 'active', page: 2 },
    { name: 'the last page with a status', id: 'rule-118', status: 'active', page: 3 },
  ] as const)('finds a rule on $name', async ({ id, status, page }) => {
    answerWithRules();

    expect(await findPage(id, status)).toBe(page);
    expect(findAll).toHaveBeenLastCalledWith({
      page,
      limit: PAGE_SIZE,
      ...(status === undefined ? {} : { status }),
    });
  });

  it('answers with nothing when no page holds the rule', async () => {
    answerWithRules();

    expect(await findPage('deleted')).toBeNull();
    expect(await findPage('paused', 'active')).toBeNull();
  });

  it('answers with nothing when a read fails', async () => {
    findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

    expect(await findPage('rule-0')).toBeNull();
  });
});
