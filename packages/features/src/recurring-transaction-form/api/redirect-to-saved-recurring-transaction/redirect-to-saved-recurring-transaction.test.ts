import { afterEach, describe, expect, it, vi } from 'vitest';

import type {
  RecurringTransactionResponseDto,
  RecurringTransactionStatus,
} from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { buildRule } from '../test-support/form-action-fixtures';
import { redirectToSavedRecurringTransaction } from './redirect-to-saved-recurring-transaction';

const { redirect, revalidatePath } = vi.hoisted(() => ({
  redirect: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const PAGE_SIZE = 50;
const FIRST_PAGE = 1;
const ACTIVE_RULE_COUNT = 119;
const RULE_WITHOUT_DATE = buildRule({ id: 'finished', nextDate: null, status: 'finished' });
const RULE_LIST = [
  ...Array.from({ length: ACTIVE_RULE_COUNT }, (_rule, index) =>
    buildRule({ id: `rule-${String(index)}` }),
  ),
  RULE_WITHOUT_DATE,
];

const findAll = vi.fn<RecurringTransactionsApi['findAll']>();
const API = createFakeBackendApi({ recurringTransactions: { findAll } }).recurringTransactions;

const answerWithRules = (ruleList: RecurringTransactionResponseDto[]): void => {
  findAll.mockImplementation(async ({ page = FIRST_PAGE, limit = PAGE_SIZE, status }) => {
    const matchList = ruleList.filter((rule) => status === undefined || rule.status === status);

    return {
      data: matchList.slice((page - FIRST_PAGE) * limit, page * limit),
      meta: { page, limit, total: matchList.length },
    };
  });
};

const redirectTo = async (
  savedRule: RecurringTransactionResponseDto,
  status?: RecurringTransactionStatus,
): Promise<unknown> => {
  await redirectToSavedRecurringTransaction({
    recurringTransactionsApi: API,
    savedRule,
    status,
    locale: 'en',
  });

  return redirect.mock.lastCall;
};

const prepareRedirect = (query: Record<string, string>) => [
  { href: { pathname: '/transactions/recurring', query }, locale: 'en' },
];

afterEach(() => {
  vi.resetAllMocks();
});

describe('redirectToSavedRecurringTransaction', () => {
  it.each([
    ['the first page', 'rule-0', {}],
    ['the first page', 'rule-49', {}],
    ['a later page', 'rule-50', { page: '2' }],
    ['the last page', 'rule-118', { page: '3' }],
  ])('opens %s without a status when it holds %s', async (_name, id, query) => {
    answerWithRules(RULE_LIST);

    expect(await redirectTo(buildRule({ id }))).toEqual(prepareRedirect(query));
  });

  it('opens the last page without a status for a rule without a next date', async () => {
    answerWithRules(RULE_LIST);

    expect(await redirectTo(RULE_WITHOUT_DATE)).toEqual(prepareRedirect({ page: '3' }));
  });

  it('refreshes the recurring and the ordinary transactions', async () => {
    answerWithRules(RULE_LIST);

    await redirectTo(buildRule({ id: 'rule-0' }));

    expect(revalidatePath.mock.calls).toEqual([['/transactions/recurring'], ['/transactions']]);
  });
});

describe('redirectToSavedRecurringTransaction with a status', () => {
  it('opens the page of the filtered list to which the edit moved the rule', async () => {
    const [movedRule, ...otherRuleList] = RULE_LIST.filter(({ status }) => status === 'active');
    const editedRule = buildRule({ ...movedRule, nextDate: '2100-01-01' });
    answerWithRules([
      RULE_WITHOUT_DATE,
      ...otherRuleList.filter((_rule, index) => index < PAGE_SIZE),
      editedRule,
    ]);

    expect(await redirectTo(editedRule, 'active')).toEqual(
      prepareRedirect({ status: 'active', page: '2' }),
    );
    expect(findAll).toHaveBeenLastCalledWith({ page: 2, limit: PAGE_SIZE, status: 'active' });
  });

  it('opens the first page and reads no list when the status hides the rule', async () => {
    expect(await redirectTo(RULE_WITHOUT_DATE, 'active')).toEqual(
      prepareRedirect({ status: 'active' }),
    );
    expect(findAll).not.toHaveBeenCalled();
  });

  it('opens the first page with the status when the list cannot be read', async () => {
    findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

    expect(await redirectTo(buildRule(), 'active')).toEqual(prepareRedirect({ status: 'active' }));
  });

  it('opens the first page with the status when no page holds the rule', async () => {
    answerWithRules(RULE_LIST);

    expect(await redirectTo(buildRule({ id: 'deleted' }), 'active')).toEqual(
      prepareRedirect({ status: 'active' }),
    );
  });
});
