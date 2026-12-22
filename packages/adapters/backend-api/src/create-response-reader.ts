import type { AppError } from '@supertool/core/src/app-error/app-error';
import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';
import type { ExportedFile } from '@supertool/core/src/ports/backend-api';
import type { ErrorReporter } from '@supertool/core/src/ports/error-reporter';
import { EXPORT_TRUNCATED_HEADER } from '@supertool/core/src/primitives/http-header/export-truncated-header';

import { convertToApiError } from './convert-to-api-error';
import { parseFileName } from './parse-file-name';

const REPORT_SCOPE = 'backend-api';
const CONTENT_DISPOSITION_HEADER = 'Content-Disposition';
const TRUNCATED_HEADER_VALUE = 'true';
const EMPTY_LENGTH = 0;

interface SdkResult<TData> {
  data: TData | undefined;
  error: unknown;
  request?: Request | undefined;
  response?: Response | undefined;
}

type SdkFailure = Pick<SdkResult<unknown>, 'error' | 'request' | 'response'>;

interface SdkSuccess<TData> {
  data: TData;
  request: Request | undefined;
  response: Response;
}

export interface ResponseReader {
  readContent: <TData>(pendingResult: Promise<SdkResult<TData>>) => Promise<TData>;
  readFile: (pendingResult: Promise<SdkResult<unknown>>) => Promise<ExportedFile>;
  readNothing: (pendingResult: Promise<SdkResult<unknown>>) => Promise<void>;
}

const checkIsUnexpected = ({ code, statusCode }: AppError): boolean =>
  code === UNKNOWN_ERROR_CODE ||
  (statusCode !== undefined && statusCode >= HTTP_STATUS_CODE.InternalServerError);

const prepareReportContext = (request: Request | undefined): Record<string, string> =>
  request === undefined
    ? { scope: REPORT_SCOPE }
    : { scope: REPORT_SCOPE, method: request.method, path: new URL(request.url).pathname };

const checkHasContent = (data: unknown): boolean =>
  Array.isArray(data) ||
  (typeof data === 'object' && data !== null && Object.keys(data).length > EMPTY_LENGTH);

export const createResponseReader = (errorReporter: ErrorReporter): ResponseReader => {
  const prepareError = ({ error, request, response }: SdkFailure): AppError => {
    const apiError = convertToApiError({ error, response });

    if (checkIsUnexpected(apiError)) {
      errorReporter.report(apiError, prepareReportContext(request));
    }

    return apiError;
  };

  const getSuccess = async <TData>(
    pendingResult: Promise<SdkResult<TData>>,
  ): Promise<SdkSuccess<TData>> => {
    const { data, error, request, response } = await pendingResult;

    if (error !== undefined || data === undefined || response === undefined) {
      throw prepareError({ error, request, response });
    }

    return { data, request, response };
  };

  return {
    readContent: async (pendingResult) => {
      const { data, request, response } = await getSuccess(pendingResult);

      if (!checkHasContent(data)) {
        throw prepareError({
          error: new TypeError('The response body holds no data'),
          request,
          response,
        });
      }

      return data;
    },
    readFile: async (pendingResult) => {
      const { data, request, response } = await getSuccess(pendingResult);

      if (!(data instanceof Blob)) {
        throw prepareError({
          error: new TypeError('The response body is not a file'),
          request,
          response,
        });
      }

      return {
        content: data,
        fileName: parseFileName(response.headers.get(CONTENT_DISPOSITION_HEADER)),
        isTruncated: response.headers.get(EXPORT_TRUNCATED_HEADER) === TRUNCATED_HEADER_VALUE,
      };
    },
    readNothing: async (pendingResult) => {
      await getSuccess(pendingResult);
    },
  };
};
