import type { BetterAuthOptions } from 'better-auth';
import type { Logger } from 'pino';

import { isAPIError } from 'better-auth/api';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { redactErrorInPlace } from '../shared/errors/build-loggable-error';
import { checkIsErrorLike } from '../shared/errors/describe-error';
import { getAuthRequest } from './auth-request-context';

const ERROR_TEXT = 'better-auth error';

type WriteAuthLog = NonNullable<NonNullable<BetterAuthOptions['logger']>['log']>;
type HandleAuthError = (error: unknown) => void;

const buildRequestFields = (): { req?: { method: string; url: string } } => {
  const request = getAuthRequest();

  return request === undefined ? {} : { req: { method: request.method, url: request.path } };
};

export const createAuthLog =
  (logger: Logger): WriteAuthLog =>
  (level, message: unknown, ...argumentList: unknown[]) => {
    const error = [message, ...argumentList].find(checkIsErrorLike);

    logger[level](
      { ...buildRequestFields(), ...(error !== undefined && { err: error }) },
      typeof message === 'string' && message !== '' ? message : ERROR_TEXT,
    );
  };

export const createAuthErrorHandler =
  (logger: Logger): HandleAuthError =>
  (error) => {
    if (isAPIError(error)) {
      if (error.statusCode === HTTP_STATUS_CODE.InternalServerError) {
        logger.error({ ...buildRequestFields(), err: error }, ERROR_TEXT);
      }

      return;
    }

    logger.error({ ...buildRequestFields(), err: error }, ERROR_TEXT);

    if (checkIsErrorLike(error)) {
      redactErrorInPlace(error);
      const request = getAuthRequest();
      Object.assign(error, request === undefined ? {} : { request });
    }
  };
