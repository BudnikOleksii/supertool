import type {
  CategoryResponseDto,
  RecurringTransactionResponseDto,
  TransactionListResponseDto,
  TransactionResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { Profile } from '@supertool/entities/src/session/model/profile';

export const LOCALE = 'uk';

export const REDIRECT_SIGNAL = new Error('NEXT_REDIRECT');

export const SIGNED_OUT_ERROR = new AppError({
  code: ErrorCode.Unauthorized,
  message: 'No session',
});

export const NOT_FOUND_ERROR = new AppError({ code: ErrorCode.NotFound, message: 'Not found' });

export const FAILED_REQUEST_ERROR = new AppError({
  code: UNKNOWN_ERROR_CODE,
  message: 'The API request failed',
});

export const PROFILE_WITHOUT_CURRENCY: Profile = {
  id: 'user-id',
  email: 'a@b.com',
  name: 'Ann',
  role: 'user',
  locale: 'en',
  onboardingCompleted: true,
};

export const PROFILE: Profile = { ...PROFILE_WITHOUT_CURRENCY, defaultCurrency: 'UAH' };

export const NEW_USER_PROFILE: Profile = {
  ...PROFILE,
  defaultCurrency: null,
  onboardingCompleted: false,
};

export const CATEGORY: CategoryResponseDto = {
  id: 'category-1',
  name: 'Food',
  type: 'expense',
  parentId: null,
  monthlyLimit: null,
  createdAt: '2025-02-03T00:00:00.000Z',
  updatedAt: '2025-02-03T00:00:00.000Z',
};

export const TRANSACTION: TransactionResponseDto = {
  id: 'transaction-1',
  date: '2025-02-03',
  type: 'expense',
  amount: '10.00',
  currency: 'UAH',
  categoryId: CATEGORY.id,
  note: '',
  categoryName: CATEGORY.name,
  categoryParentName: null,
  createdAt: '2025-02-03T00:00:00.000Z',
  updatedAt: '2025-02-03T00:00:00.000Z',
};

export const RULE: RecurringTransactionResponseDto = {
  id: 'rule-1',
  type: 'expense',
  amount: '10.00',
  currency: 'UAH',
  note: '',
  categoryId: CATEGORY.id,
  categoryName: CATEGORY.name,
  categoryParentName: null,
  startDate: '2025-02-03',
  interval: 'month',
  step: 1,
  endDate: null,
  nextDate: null,
  status: 'paused',
  createdAt: '2025-02-03T00:00:00.000Z',
  updatedAt: '2025-02-03T00:00:00.000Z',
};

export const LATEST_TRANSACTION_PAGE: TransactionListResponseDto = {
  data: [TRANSACTION],
  meta: { page: 1, limit: 1, total: 1 },
};
