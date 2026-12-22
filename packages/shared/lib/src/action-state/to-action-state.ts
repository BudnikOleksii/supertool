import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';

import type { ActionState } from './action-state';

type ErrorActionState = Extract<ActionState, { status: 'error' }>;

export const toActionState = (error: unknown): ErrorActionState => {
  if (!(error instanceof AppError)) {
    throw error;
  }

  if (error.code === UNKNOWN_ERROR_CODE) {
    return { status: 'error', code: UNKNOWN_ERROR_CODE };
  }

  return { status: 'error', code: error.code, message: error.message };
};
