import { AppError, UNKNOWN_ERROR_CODE } from './app-error';

const UNKNOWN_ERROR_MESSAGE = 'Unknown error';

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) {
    return error.message;
  }

  return typeof error === 'string' ? error : UNKNOWN_ERROR_MESSAGE;
};

export const convertToAppError = (error: unknown): AppError =>
  error instanceof AppError
    ? error
    : new AppError({ code: UNKNOWN_ERROR_CODE, message: getErrorMessage(error), cause: error });
