import type { ErrorResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

const REQUEST_FAILED_MESSAGE = 'The API request failed';
const UNEXPECTED_RESPONSE_MESSAGE = 'The API sent an unexpected response';

const ERROR_CODE_SET: ReadonlySet<unknown> = new Set(Object.values(ErrorCode));

interface ConvertToApiErrorParams {
  error: unknown;
  response: Response | undefined;
}

const checkIsApiErrorBody = (value: unknown): value is ErrorResponseDto =>
  typeof value === 'object' &&
  value !== null &&
  'statusCode' in value &&
  typeof value.statusCode === 'number' &&
  'code' in value &&
  ERROR_CODE_SET.has(value.code) &&
  'message' in value &&
  typeof value.message === 'string';

export const convertToApiError = ({ error, response }: ConvertToApiErrorParams): AppError => {
  if (response === undefined) {
    return new AppError({
      code: UNKNOWN_ERROR_CODE,
      message: REQUEST_FAILED_MESSAGE,
      cause: error,
    });
  }

  if (checkIsApiErrorBody(error)) {
    return new AppError({
      code: error.code,
      message: error.message,
      statusCode: error.statusCode,
      details: error.details,
    });
  }

  return new AppError({
    code: UNKNOWN_ERROR_CODE,
    message: UNEXPECTED_RESPONSE_MESSAGE,
    statusCode: response.status,
    cause: error,
  });
};
