import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

const AUTH_ERROR_KEY_BY_CODE: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'invalidCredentials',
  USER_ALREADY_EXISTS: 'userExists',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'userExists',
  INVALID_PASSWORD: 'invalidCurrentPassword',
  PASSWORD_TOO_SHORT: 'passwordMinLength',
  [ErrorCode.TooManyRequests]: 'rateLimited',
};

export const getAuthErrorMessageKey = (code: string): string =>
  AUTH_ERROR_KEY_BY_CODE[code] ?? 'generic';
