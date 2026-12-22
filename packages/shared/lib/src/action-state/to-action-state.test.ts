import { describe, expect, it } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import { toActionState } from './to-action-state';

describe('toActionState', () => {
  it('turns an AppError into an error state with its code and message', () => {
    const error = new AppError({ code: ErrorCode.Conflict, message: 'Category has children' });

    expect(toActionState(error)).toEqual({
      status: 'error',
      code: 'CONFLICT',
      message: 'Category has children',
    });
  });

  it('keeps the UNKNOWN code of an unexpected backend failure', () => {
    const error = new AppError({ code: UNKNOWN_ERROR_CODE, message: 'fetch failed' });

    expect(toActionState(error)).toMatchObject({ status: 'error', code: UNKNOWN_ERROR_CODE });
  });

  it.each([new TypeError('bug'), 'NEXT_REDIRECT', undefined])(
    'rethrows %s untouched, because it is not an AppError',
    (thrown) => {
      let caught: unknown = 'nothing was thrown';

      try {
        toActionState(thrown);
      } catch (error) {
        caught = error;
      }

      expect(caught).toBe(thrown);
    },
  );
});
