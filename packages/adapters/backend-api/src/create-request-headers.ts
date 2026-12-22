import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';

const INVALID_COOKIE_MESSAGE = 'The request cookies cannot be sent to the API';

export const createRequestHeaders = (cookieHeader: string): Headers => {
  try {
    return new Headers({ Cookie: cookieHeader });
  } catch {
    throw new AppError({ code: UNKNOWN_ERROR_CODE, message: INVALID_COOKIE_MESSAGE });
  }
};
