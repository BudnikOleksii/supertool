import { describe, expect, it } from 'vitest';

import { AppError } from './app-error';
import { ErrorCode } from './error-codes';
import { parseRefusalReason } from './parse-refusal-reason';

const REASON_LIST = ['FILE_LOCKED', 'NO_DATE_LEFT'] as const;

const prepareError = (details: unknown): AppError =>
  new AppError({ code: ErrorCode.ValidationError, message: 'Refused', details });

describe('parseRefusalReason', () => {
  it.each(REASON_LIST)('returns the reason %s of the list', (reason) => {
    expect(parseRefusalReason(prepareError({ reason, other: 1 }), REASON_LIST)).toBe(reason);
  });

  it.each([
    [
      'an error that is no AppError',
      Object.assign(new Error('x'), { details: { reason: 'FILE_LOCKED' } }),
    ],
    ['undefined', undefined],
    ['an AppError without details', prepareError(undefined)],
    ['details that are null', prepareError(null)],
    ['details that are a text', prepareError('FILE_LOCKED')],
    ['details without a reason', prepareError({ rowErrorList: [] })],
    ['a reason that is no text', prepareError({ reason: ['FILE_LOCKED'] })],
    ['a reason that is not in the list', prepareError({ reason: 'OTHER_REASON' })],
  ])('returns undefined for %s', (_name, error) => {
    expect(parseRefusalReason(error, REASON_LIST)).toBeUndefined();
  });
});
