import { DatabaseError } from 'pg';

import type { ErrorLike } from './describe-error';

import { getCauseList } from './build-loggable-error';
import { checkIsErrorLike, describeError } from './describe-error';
import { redactFailedQueryText } from './redact-failed-query-text';

const CAUSE_PREFIX = '\ncaused by: ';

const buildErrorText = (error: ErrorLike): string => {
  const { message } = describeError(error);

  return error instanceof DatabaseError && error.code !== undefined
    ? `${message} (code ${error.code})`
    : message;
};

export const buildFailureText = (error: unknown): string =>
  checkIsErrorLike(error)
    ? [error, ...getCauseList(error)].map(buildErrorText).join(CAUSE_PREFIX)
    : redactFailedQueryText(String(error));
